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
  const existing = await prisma.service.findFirst({
    where: { id, barbershopId: session.barbershopId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Serviço não encontrado." },
      { status: 404 }
    );
  }

  const body = await req.json();

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = String(body.name).trim();
  if (body.description !== undefined)
    data.description = String(body.description).trim();
  if (body.priceCents !== undefined)
    data.priceCents = Math.max(0, Math.round(Number(body.priceCents) || 0));
  if (body.costCents !== undefined)
    data.costCents = Math.max(0, Math.round(Number(body.costCents) || 0));
  if (body.durationMin !== undefined)
    data.durationMin = Math.max(30, Number(body.durationMin) || 30);
  if (body.active !== undefined) data.active = Boolean(body.active);

  const service = await prisma.service.update({
    where: { id },
    data,
  });

  return NextResponse.json({ service });
}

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
  const existing = await prisma.service.findFirst({
    where: { id, barbershopId: session.barbershopId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Serviço não encontrado." },
      { status: 404 }
    );
  }

  const usageCount = await prisma.appointmentService.count({
    where: { serviceId: id },
  });

  if (usageCount > 0) {
    const service = await prisma.service.update({
      where: { id },
      data: { active: false },
    });
    return NextResponse.json({
      service,
      softDeleted: true,
      message: "Serviço desativado pois possui agendamentos vinculados.",
    });
  }

  await prisma.service.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
