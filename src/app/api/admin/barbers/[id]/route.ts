import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import { requireActiveSubscription } from "@/lib/subscription";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription(session.barbershopId);
  if (blocked) return blocked;

  const { id } = await context.params;
  const existing = await prisma.barber.findFirst({
    where: { id, barbershopId: session.barbershopId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Profissional não encontrado." },
      { status: 404 }
    );
  }

  const body = await req.json();

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = String(body.name).trim();
  if (body.specialty !== undefined) data.specialty = String(body.specialty).trim();
  if (body.bio !== undefined) data.bio = String(body.bio).trim();
  if (body.photoUrl !== undefined)
    data.photoUrl = body.photoUrl ? String(body.photoUrl).trim() : null;
  if (body.commissionPct !== undefined)
    data.commissionPct = Math.min(
      100,
      Math.max(0, Math.round(Number(body.commissionPct) || 0))
    );
  if (body.workStart !== undefined) data.workStart = String(body.workStart);
  if (body.workEnd !== undefined) data.workEnd = String(body.workEnd);
  if (body.breakStart !== undefined)
    data.breakStart = body.breakStart ? String(body.breakStart) : null;
  if (body.breakEnd !== undefined)
    data.breakEnd = body.breakEnd ? String(body.breakEnd) : null;
  if (body.active !== undefined) data.active = Boolean(body.active);

  const barber = await prisma.barber.update({
    where: { id },
    data,
  });

  return NextResponse.json({ barber });
}
