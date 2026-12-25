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

  if (body.name !== undefined) {
    const newName = String(body.name).trim();
    if (newName.length < 2) {
      return NextResponse.json(
        { error: "O nome do serviço deve ter pelo menos 2 caracteres." },
        { status: 400 }
      );
    }
    const duplicate = await prisma.service.findFirst({
      where: {
        barbershopId: session.barbershopId,
        id: { not: id },
        name: { equals: newName, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "Já existe outro serviço cadastrado com esse nome." },
        { status: 409 }
      );
    }
    data.name = newName;
  }

  if (body.description !== undefined)
    data.description = String(body.description).trim();

  if (body.priceCents !== undefined) {
    const rawPrice = Number(body.priceCents);
    if (!Number.isFinite(rawPrice) || Math.round(rawPrice) <= 0) {
      return NextResponse.json(
        { error: "O preço do serviço deve ser maior que zero." },
        { status: 400 }
      );
    }
    data.priceCents = Math.round(rawPrice);
  }

  if (body.costCents !== undefined) {
    const rawCost = Number(body.costCents);
    if (!Number.isFinite(rawCost) || Math.round(rawCost) < 0) {
      return NextResponse.json(
        { error: "O custo do serviço não pode ser negativo." },
        { status: 400 }
      );
    }
    data.costCents = Math.round(rawCost);
  }

  if (body.durationMin !== undefined) {
    const durationMin = Math.round(Number(body.durationMin) || 30);
    if (durationMin < 5 || durationMin > 240 || durationMin % 5 !== 0) {
      return NextResponse.json(
        { error: "A duração deve ser entre 5 e 240 minutos, em múltiplos de 5 (ex: 15, 30, 45)." },
        { status: 400 }
      );
    }
    data.durationMin = durationMin;
  }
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
