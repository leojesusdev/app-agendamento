import { prisma } from "./prisma";
import { signBookingToken } from "./tokens";
import { getBarbershopPublicUrl } from "./tenant";
import {
  formatDateWithWeekdayBR,
  formatPriceBRL,
  normalizePhone,
} from "./schedule";

export function getAppBaseUrl(requestUrl?: string): string {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/$/, "");
  }
  if (requestUrl) {
    try {
      return new URL(requestUrl).origin;
    } catch {
      // ignore
    }
  }
  return "http://localhost:3000";
}

export async function sendWhatsAppMessage(params: {
  barbershopId: string;
  phone: string;
  body: string;
}) {
  const phone = normalizePhone(params.phone);
  const barbershop = await prisma.barbershop.findUnique({
    where: { id: params.barbershopId },
    select: {
      whatsappProvider: true,
      whatsappApiUrl: true,
      whatsappApiKey: true,
      whatsappInstance: true,
      whatsappMetaToken: true,
      whatsappMetaPhoneId: true,
    },
  });

  const provider = (
    barbershop?.whatsappProvider ||
    process.env.WHATSAPP_PROVIDER ||
    "simulator"
  ).toLowerCase();

  let status = "SENT";

  if (provider === "evolution") {
    const apiUrl = (
      barbershop?.whatsappApiUrl ||
      process.env.EVOLUTION_API_URL ||
      ""
    ).replace(/\/$/, "");
    const apiKey = barbershop?.whatsappApiKey || process.env.EVOLUTION_API_KEY;
    const instance =
      barbershop?.whatsappInstance || process.env.EVOLUTION_INSTANCE;

    if (apiUrl && apiKey && instance) {
      try {
        const res = await fetch(`${apiUrl}/message/sendText/${instance}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: apiKey,
          },
          body: JSON.stringify({
            number: phone,
            text: params.body,
          }),
        });
        status = res.ok ? "DELIVERED" : "FAILED";
      } catch {
        status = "FAILED";
      }
    } else {
      status = "FAILED";
    }
  } else if (provider === "meta") {
    const token =
      barbershop?.whatsappMetaToken || process.env.META_WHATSAPP_TOKEN;
    const phoneNumberId =
      barbershop?.whatsappMetaPhoneId ||
      process.env.META_WHATSAPP_PHONE_NUMBER_ID;

    if (token && phoneNumberId) {
      try {
        const res = await fetch(
          `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: phone,
              type: "text",
              text: { body: params.body },
            }),
          }
        );
        status = res.ok ? "DELIVERED" : "FAILED";
      } catch {
        status = "FAILED";
      }
    } else {
      status = "FAILED";
    }
  } else {
    status = "DELIVERED";
  }

  return prisma.whatsAppMessage.create({
    data: {
      barbershopId: params.barbershopId,
      phone,
      direction: "OUTBOUND",
      body: params.body,
      provider,
      status,
    },
  });
}

export async function handleInboundWhatsAppMessage(params: {
  barbershopId: string;
  phone: string;
  text: string;
  requestUrl?: string;
}) {
  const phone = normalizePhone(params.phone);
  const barbershop = await prisma.barbershop.findUnique({
    where: { id: params.barbershopId },
  });

  if (!barbershop) {
    throw new Error("Barbearia não encontrada.");
  }

  const provider = (barbershop.whatsappProvider || "simulator").toLowerCase();

  await prisma.whatsAppMessage.create({
    data: {
      barbershopId: barbershop.id,
      phone,
      direction: "INBOUND",
      body: params.text.trim() || "Olá",
      provider,
      status: "DELIVERED",
    },
  });

  const token = signBookingToken(phone);
  const publicBase = getBarbershopPublicUrl(barbershop.slug, params.requestUrl);
  const bookingUrl = `${publicBase}?t=${token}`;

  const template =
    barbershop.welcomeMessage ||
    `Olá! Bem-vindo à *${barbershop.name}* 💈\n\nAcesse o link abaixo para realizar seu agendamento:\n\n{{LINK}}`;

  const replyText = template.includes("{{LINK}}")
    ? template.replace("{{LINK}}", bookingUrl)
    : `${template}\n\n${bookingUrl}`;

  const outbound = await sendWhatsAppMessage({
    barbershopId: barbershop.id,
    phone,
    body: replyText,
  });

  return { bookingUrl, outbound };
}

export async function sendAppointmentConfirmation(params: {
  barbershopId: string;
  barbershopSlug: string;
  customerName: string;
  customerPhone: string;
  barberName: string;
  date: string;
  startTime: string;
  endTime: string;
  totalPriceCents: number;
  totalDurationMin: number;
  services: Array<{ serviceName: string; priceCents: number }>;
  manageToken: string;
  barbershopName: string;
  barbershopAddress: string;
  cancelNoticeHours: number;
  requestUrl?: string;
  isReschedule?: boolean;
}) {
  const appBase = getAppBaseUrl(params.requestUrl);
  const manageUrl = `${appBase}/agendamento/${params.manageToken}`;
  const servicesLines = params.services
    .map((s) => `  • ${s.serviceName} (${formatPriceBRL(s.priceCents)})`)
    .join("\n");

  const header = params.isReschedule
    ? `🔄 *Agendamento Reagendado — ${params.barbershopName}*`
    : `✅ *Agendamento Confirmado — ${params.barbershopName}*`;

  const body = [
    header,
    "",
    `Olá, *${params.customerName}*! Seu horário está garantido:`,
    "",
    `✂️ *Serviços:*`,
    servicesLines,
    `💰 *Total:* ${formatPriceBRL(params.totalPriceCents)} (${params.totalDurationMin} min)`,
    `💈 *Profissional:* ${params.barberName}`,
    `📅 *Data:* ${formatDateWithWeekdayBR(params.date)}`,
    `⏰ *Horário:* ${params.startTime} às ${params.endTime}`,
    params.barbershopAddress ? `📍 *Endereço:* ${params.barbershopAddress}` : "",
    "",
    `⏳ *Importante:* Por favor, chegue com *10 minutos de antecedência* ao horário agendado.`,
    "",
    `Precisa cancelar ou reagendar? (Sem custo com até ${params.cancelNoticeHours}h de antecedência):`,
    manageUrl,
    "",
    `Te aguardamos na ${params.barbershopName}! 💈`,
  ]
    .filter((line) => line !== undefined)
    .join("\n");

  return sendWhatsAppMessage({
    barbershopId: params.barbershopId,
    phone: params.customerPhone,
    body,
  });
}

export async function sendAppointmentCancellation(params: {
  barbershopId: string;
  barbershopSlug: string;
  customerName: string;
  customerPhone: string;
  barberName: string;
  date: string;
  startTime: string;
  barbershopName: string;
  requestUrl?: string;
}) {
  const token = signBookingToken(normalizePhone(params.customerPhone));
  const publicBase = getBarbershopPublicUrl(
    params.barbershopSlug,
    params.requestUrl
  );
  const bookingUrl = `${publicBase}?t=${token}`;

  const body = [
    `❌ *Agendamento Cancelado — ${params.barbershopName}*`,
    "",
    `Olá, *${params.customerName}*. Confirmamos o cancelamento do seu horário:`,
    "",
    `💈 *Profissional:* ${params.barberName}`,
    `📅 *Data:* ${formatDateWithWeekdayBR(params.date)}`,
    `⏰ *Horário:* ${params.startTime}`,
    "",
    "Quando quiser marcar um novo horário, é só acessar:",
    bookingUrl,
  ].join("\n");

  return sendWhatsAppMessage({
    barbershopId: params.barbershopId,
    phone: params.customerPhone,
    body,
  });
}
