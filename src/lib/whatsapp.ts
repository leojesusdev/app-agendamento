import { prisma } from "./prisma";
import { signBookingToken } from "./tokens";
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
  phone: string;
  body: string;
}) {
  const phone = normalizePhone(params.phone);
  const provider = (process.env.WHATSAPP_PROVIDER || "simulator").toLowerCase();
  let status = "SENT";

  if (provider === "evolution") {
    const apiUrl = process.env.EVOLUTION_API_URL?.replace(/\/$/, "");
    const apiKey = process.env.EVOLUTION_API_KEY;
    const instance = process.env.EVOLUTION_INSTANCE;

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
    const token = process.env.META_WHATSAPP_TOKEN;
    const phoneNumberId = process.env.META_WHATSAPP_PHONE_NUMBER_ID;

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
      phone,
      direction: "OUTBOUND",
      body: params.body,
      provider,
      status,
    },
  });
}

export async function handleInboundWhatsAppMessage(params: {
  phone: string;
  text: string;
  baseUrl: string;
}) {
  const phone = normalizePhone(params.phone);
  const provider = (process.env.WHATSAPP_PROVIDER || "simulator").toLowerCase();

  await prisma.whatsAppMessage.create({
    data: {
      phone,
      direction: "INBOUND",
      body: params.text.trim() || "Olá",
      provider,
      status: "DELIVERED",
    },
  });

  const config = await prisma.barbershopConfig.findUnique({
    where: { id: "default" },
  });

  const token = signBookingToken(phone);
  const bookingUrl = `${params.baseUrl}/?t=${token}`;

  const template =
    config?.welcomeMessage ||
    "Olá! Bem-vindo à *Barbearia Navalha & Brasa* 💈🔥\n\nAcesse o link abaixo para realizar seu agendamento:\n\n{{LINK}}";

  const replyText = template.includes("{{LINK}}")
    ? template.replace("{{LINK}}", bookingUrl)
    : `${template}\n\n${bookingUrl}`;

  const outbound = await sendWhatsAppMessage({
    phone,
    body: replyText,
  });

  return { bookingUrl, outbound };
}

export async function sendAppointmentConfirmation(params: {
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
  baseUrl: string;
  isReschedule?: boolean;
}) {
  const manageUrl = `${params.baseUrl}/agendamento/${params.manageToken}`;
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
    `📍 *Endereço:* ${params.barbershopAddress}`,
    "",
    `⏳ *Importante:* Por favor, chegue com *10 minutos de antecedência* ao horário agendado.`,
    "",
    `Precisa cancelar ou reagendar? (Sem custo com até ${params.cancelNoticeHours}h de antecedência):`,
    manageUrl,
    "",
    "Te aguardamos na Navalha & Brasa! 🔥",
  ].join("\n");

  return sendWhatsAppMessage({
    phone: params.customerPhone,
    body,
  });
}

export async function sendAppointmentCancellation(params: {
  customerName: string;
  customerPhone: string;
  barberName: string;
  date: string;
  startTime: string;
  barbershopName: string;
  baseUrl: string;
}) {
  const token = signBookingToken(normalizePhone(params.customerPhone));
  const bookingUrl = `${params.baseUrl}/?t=${token}`;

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
    phone: params.customerPhone,
    body,
  });
}
