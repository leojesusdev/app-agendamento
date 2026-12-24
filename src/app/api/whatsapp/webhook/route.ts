import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  handleInboundWhatsAppMessage,
  isNonIndividualWhatsAppTarget,
} from "@/lib/whatsapp";
import { extractSubdomainFromHost } from "@/lib/tenant";

// Meta WhatsApp Cloud API webhook verification
export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");
  const expectedToken =
    process.env.META_WHATSAPP_VERIFY_TOKEN || "corteagendado-verify";

  if (mode === "subscribe" && token === expectedToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ status: "webhook active" });
}

// Handles inbound messages from Meta Cloud API or Evolution API
// Strictly ignores groups, channels, and broadcasts — never stores group content.
export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    let rawTarget = "";
    let text = "";

    const metaValue = payload?.entry?.[0]?.changes?.[0]?.value;
    const metaMsg = metaValue?.messages?.[0];
    if (metaMsg?.from) {
      rawTarget = String(metaMsg.from);
      text = String(metaMsg.text?.body || "Olá");
    }

    if (!rawTarget && payload?.data?.key?.remoteJid) {
      if (payload?.data?.key?.fromMe) {
        return NextResponse.json({ ignored: true });
      }
      // Mensagens de grupo no Evolution/Baileys trazem remoteJid @g.us ou key.participant preenchido
      if (payload?.data?.key?.participant) {
        return NextResponse.json({ ignored: true });
      }
      const remoteJid = String(payload.data.key.remoteJid);
      if (isNonIndividualWhatsAppTarget(remoteJid)) {
        return NextResponse.json({ ignored: true });
      }
      rawTarget = remoteJid;
      text = String(
        payload.data.message?.conversation ||
          payload.data.message?.extendedTextMessage?.text ||
          "Olá"
      );
    }

    if (!rawTarget && payload?.phone) {
      rawTarget = String(payload.phone);
      text = String(payload.text || "Olá");
    }

    if (!rawTarget || isNonIndividualWhatsAppTarget(rawTarget)) {
      return NextResponse.json({ ignored: true });
    }

    const phone = rawTarget.replace(/@.*$/, "");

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
        { error: "Barbearia não identificada." },
        { status: 404 }
      );
    }

    const result = await handleInboundWhatsAppMessage({
      barbershopId: barbershop.id,
      phone,
      text,
      requestUrl: req.url,
    });

    if (result.ignored) {
      return NextResponse.json({ ignored: true });
    }

    return NextResponse.json({
      ok: true,
      barbershop: barbershop.slug,
    });
  } catch (error) {
    console.error("WhatsApp webhook error:", error);
    return NextResponse.json(
      { error: "Erro ao processar webhook do WhatsApp." },
      { status: 500 }
    );
  }
}
