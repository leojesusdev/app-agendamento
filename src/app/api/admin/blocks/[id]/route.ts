import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import { requireActiveSubscription } from "@/lib/subscription";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription(session.barbershopId);
  if (blocked) return blocked;

  const { id } = await context.params;
  const existing = await prisma.barberBlock.findFirst({
    where: { id, barber: { barbershopId: session.barbershopId } },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Bloqueio não encontrado." },
      { status: 404 }
    );
  }

  await prisma.barberBlock.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
