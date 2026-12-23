import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/schedule";
import { handleInboundWhatsAppMessage } from "@/lib/whatsapp";
import { extractSubdomainFromHost } from "@/lib/tenant";

async function resolveBarbershop(req: NextRequest, bodySlug?: string) {
  const slug = (
    bodySlug ||
    req.nextUrl.searchParams.get("slug") ||
    extractSubdomainFromHost(req.headers.get("host")) ||
    ""
  )
    .toLowerCase()
    .trim();

  if (slug) {
    return prisma.barbershop.findUnique({ where: { slug } });
  }
  return prisma.barbershop.findFirst({ orderBy: { createdAt: "asc" } });
}

export async function GET(req: NextRequest) {
  try {
    const rawPhone = req.nextUrl.searchParams.get("phone") || "11999998888";
    const phone = normalizePhone(rawPhone);
    const barbershop = await resolveBarbershop(req);

    if (!barbershop) {
      return NextResponse.json({ phone, messages: [], barbershop: null });
    }

    const messages = await prisma.whatsAppMessage.findMany({
      where: { barbershopId: barbershop.id, phone },
      orderBy: { createdAt: "asc" },
      take: 100,
    });

    return NextResponse.json({
      phone,
      messages,
      barbershop: {
        id: barbershop.id,
        name: barbershop.name,
        slug: barbershop.slug,
      },
    });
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

    const barbershop = await resolveBarbershop(req, body.slug);
    if (!barbershop) {
      return NextResponse.json(
        { error: "Barbearia não encontrada." },
        { status: 404 }
      );
    }

    await handleInboundWhatsAppMessage({
      barbershopId: barbershop.id,
      phone,
      text,
      requestUrl: req.url,
    });

    const messages = await prisma.whatsAppMessage.findMany({
      where: { barbershopId: barbershop.id, phone },
      orderBy: { createdAt: "asc" },
      take: 100,
    });

    return NextResponse.json({
      phone,
      messages,
      barbershop: {
        id: barbershop.id,
        name: barbershop.name,
        slug: barbershop.slug,
      },
    });
  } catch (error) {
    console.error("Simulator POST error:", error);
    return NextResponse.json(
      { error: "Erro ao simular mensagem." },
      { status: 500 }
    );
  }
}
