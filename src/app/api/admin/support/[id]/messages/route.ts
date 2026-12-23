import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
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

  const ticket = await prisma.supportTicket.findFirst({
    where: { id, barbershopId: session.barbershopId },
    select: { id: true, status: true },
  });

  if (!ticket) {
    return NextResponse.json(
      { error: "Chamado não encontrado." },
      { status: 404 }
    );
  }

  const [msg] = await prisma.$transaction([
    prisma.supportMessage.create({
      data: {
        ticketId: id,
        senderRole: "OWNER",
        senderName: session.name || "Barbearia",
        body: text,
      },
    }),
    // Reabre automaticamente caso estivesse resolvido
    ...(ticket.status === "RESOLVED"
      ? [
          prisma.supportTicket.update({
            where: { id },
            data: { status: "OPEN" },
          }),
        ]
      : []),
  ]);

  return NextResponse.json({ message: msg }, { status: 201 });
}
