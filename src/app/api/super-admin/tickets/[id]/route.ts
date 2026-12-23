import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSuperAdminSession } from "@/lib/tokens";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSuperAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acesso restrito ao Super Admin." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = await req.json();
  const status = String(body.status || "").toUpperCase();

  if (!["OPEN", "RESOLVED"].includes(status)) {
    return NextResponse.json({ error: "Status inválido." }, { status: 400 });
  }

  const ticket = await prisma.supportTicket.update({
    where: { id },
    data: { status },
  });

  return NextResponse.json({ ticket });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSuperAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acesso restrito ao Super Admin." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = await req.json();
  const text = String(body.message || "").trim();

  if (!text) {
    return NextResponse.json(
      { error: "Digite uma mensagem para enviar." },
      { status: 400 }
    );
  }

  const ticket = await prisma.supportTicket.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!ticket) {
    return NextResponse.json(
      { error: "Chamado não encontrado." },
      { status: 404 }
    );
  }

  const msg = await prisma.supportMessage.create({
    data: {
      ticketId: id,
      senderRole: "SUPER_ADMIN",
      senderName: session.name || "Suporte Corte Agendado",
      body: text,
    },
  });

  return NextResponse.json({ message: msg }, { status: 201 });
}
