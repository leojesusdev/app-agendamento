import { NextRequest, NextResponse } from "next/server";
import { getAppBaseUrl, handleInboundWhatsAppMessage } from "@/lib/whatsapp";

// Meta WhatsApp Cloud API webhook verification
export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");
  const expectedToken =
    process.env.META_WHATSAPP_VERIFY_TOKEN || "navalha-e-brasa-verify";

  if (mode === "subscribe" && token === expectedToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ status: "webhook active" });
}

// Handles inbound messages from Meta Cloud API, Evolution API, or generic payloads
export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    let phone = "";
    let text = "";

    // 1. Meta WhatsApp Cloud API format
    const metaMsg =
      payload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (metaMsg?.from) {
      phone = String(metaMsg.from);
      text = String(metaMsg.text?.body || "Olá");
    }

    // 2. Evolution API format (MESSAGES_UPSERT)
    if (!phone && payload?.data?.key?.remoteJid && !payload?.data?.key?.fromMe) {
      phone = String(payload.data.key.remoteJid).replace(/@.*$/, "");
      text = String(
        payload.data.message?.conversation ||
          payload.data.message?.extendedTextMessage?.text ||
          "Olá"
      );
    }

    // 3. Generic / direct webhook format
    if (!phone && payload?.phone) {
      phone = String(payload.phone);
      text = String(payload.text || "Olá");
    }

    if (!phone) {
      return NextResponse.json({ ignored: true });
    }

    const result = await handleInboundWhatsAppMessage({
      phone,
      text,
      baseUrl: getAppBaseUrl(req.url),
    });

    return NextResponse.json({
      ok: true,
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
