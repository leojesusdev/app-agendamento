import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleInboundWhatsAppMessage } from "@/lib/whatsapp";
import { extractSubdomainFromHost } from "@/lib/tenant";

// Meta WhatsApp Cloud API webhook verification
export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");
  const expectedToken =
    process.env.META_WHATSAPP_VERIFY_TOKEN || "agendabarber-verify";

  if (mode === "subscribe" && token === expectedToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ status: "webhook active" });
}

// Handles inbound messages from Meta Cloud API, Evolution API, or generic payloads
// Identify barbershop via ?slug=..., subdomain, Evolution `instance`, or Meta `phone_number_id`
export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    let phone = "";
    let text = "";

    const metaValue = payload?.entry?.[0]?.changes?.[0]?.value;
    const metaMsg = metaValue?.messages?.[0];
    if (metaMsg?.from) {
      phone = String(metaMsg.from);
      text = String(metaMsg.text?.body || "Olá");
    }

    if (!phone && payload?.data?.key?.remoteJid && !payload?.data?.key?.fromMe) {
      const remoteJid = String(payload.data.key.remoteJid);
      // Ignora grupos (@g.us), canais (@newsletter) e status (status@broadcast)
      if (
        remoteJid.endsWith("@g.us") ||
        remoteJid.endsWith("@newsletter") ||
        remoteJid === "status@broadcast" ||
        !remoteJid.endsWith("@s.whatsapp.net")
      ) {
        return NextResponse.json({
          ignored: true,
          reason: "non_individual_chat",
        });
      }
      phone = remoteJid.replace(/@.*$/, "");
      text = String(
        payload.data.message?.conversation ||
          payload.data.message?.extendedTextMessage?.text ||
          "Olá"
      );
    }

    if (!phone && payload?.phone) {
      phone = String(payload.phone);
      text = String(payload.text || "Olá");
    }

    if (!phone) {
      return NextResponse.json({ ignored: true });
    }

    // Resolve barbershop
    const slug = (
      req.nextUrl.searchParams.get("slug") ||
      extractSubdomainFromHost(req.headers.get("host")) ||
      ""
    )
      .toLowerCase()
      .trim();

    let barbershop = slug
      ? await prisma.barbershop.findUnique({ where: { slug } })
      : null;

    if (!barbershop && payload?.instance) {
      barbershop = await prisma.barbershop.findFirst({
        where: { whatsappInstance: String(payload.instance) },
      });
    }

    if (!barbershop && metaValue?.metadata?.phone_number_id) {
      barbershop = await prisma.barbershop.findFirst({
        where: {
          whatsappMetaPhoneId: String(metaValue.metadata.phone_number_id),
        },
      });
    }

    if (!barbershop) {
      return NextResponse.json(
        { error: "Barbearia não identificada para este webhook." },
        { status: 404 }
      );
    }

    const result = await handleInboundWhatsAppMessage({
      barbershopId: barbershop.id,
      phone,
      text,
      requestUrl: req.url,
    });

    return NextResponse.json({
      ok: true,
      barbershop: barbershop.slug,
      bookingUrl: result.bookingUrl,
    });
  } catch (error) {
    console.error("WhatsApp webhook error:", error);
    return NextResponse.json(
      { error: "Erro ao processar webhook do WhatsApp." },
      { status: 500 }
    );
  }
}
