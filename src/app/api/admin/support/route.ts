import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import { getSupportInfo } from "@/lib/subscription";

export async function GET() {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const tickets = await prisma.supportTicket.findMany({
    where: { barbershopId: session.barbershopId },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const support = await getSupportInfo();

  return NextResponse.json({
    support,
    tickets,
  });
}

export async function POST(req: NextRequest) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const body = await req.json();
  const subject = String(body.subject || "").trim();
  const message = String(body.message || "").trim();

  if (!subject || !message) {
    return NextResponse.json(
      { error: "Informe o assunto e a mensagem do chamado." },
      { status: 400 }
    );
  }

  const ticket = await prisma.supportTicket.create({
    data: {
      barbershopId: session.barbershopId,
      subject,
      message,
      status: "OPEN",
    },
    include: { messages: true },
  });

  return NextResponse.json({ ticket }, { status: 201 });
}
