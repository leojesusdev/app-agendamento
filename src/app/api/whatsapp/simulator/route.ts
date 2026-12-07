import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/schedule";
import { getAppBaseUrl, handleInboundWhatsAppMessage } from "@/lib/whatsapp";

export async function GET(req: NextRequest) {
  try {
    const rawPhone = req.nextUrl.searchParams.get("phone") || "11999998888";
    const phone = normalizePhone(rawPhone);

    const messages = await prisma.whatsAppMessage.findMany({
      where: { phone },
      orderBy: { createdAt: "asc" },
      take: 100,
    });

    return NextResponse.json({ phone, messages });
  } catch (error) {
    console.error("Simulator GET error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar mensagens." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawPhone = String(body.phone || "11999998888");
    const text = String(body.text || "Olá! Gostaria de agendar um horário.");
    const phone = normalizePhone(rawPhone);

    if (!phone || phone.length < 10) {
      return NextResponse.json(
        { error: "Informe um número de WhatsApp válido com DDD." },
        { status: 400 }
      );
    }

    await handleInboundWhatsAppMessage({
      phone,
      text,
      baseUrl: getAppBaseUrl(req.url),
    });

    const messages = await prisma.whatsAppMessage.findMany({
      where: { phone },
      orderBy: { createdAt: "asc" },
      take: 100,
    });

    return NextResponse.json({ phone, messages });
  } catch (error) {
    console.error("Simulator POST error:", error);
    return NextResponse.json(
      { error: "Erro ao simular mensagem." },
      { status: 500 }
    );
  }
}
