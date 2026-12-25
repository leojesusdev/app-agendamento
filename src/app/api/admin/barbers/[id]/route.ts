import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import { requireActiveSubscription } from "@/lib/subscription";
import { validateBarberSchedule } from "@/lib/validation";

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
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Profissional não encontrado." },
      { status: 404 }
    );
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (body.name !== undefined) {
    const newName = String(body.name).trim();
    if (newName.length < 2) {
      return NextResponse.json(
        { error: "O nome do profissional deve ter pelo menos 2 caracteres." },
        { status: 400 }
      );
    }
    data.name = newName;
  }
  if (body.specialty !== undefined) data.specialty = String(body.specialty).trim();
  if (body.bio !== undefined) data.bio = String(body.bio).trim();
  if (body.photoUrl !== undefined)
    data.photoUrl = body.photoUrl ? String(body.photoUrl).trim() : null;

  const nextWorkStart =
    body.workStart !== undefined ? String(body.workStart).trim() : existing.workStart;
  const nextWorkEnd =
    body.workEnd !== undefined ? String(body.workEnd).trim() : existing.workEnd;
  const nextBreakStart =
    body.breakStart !== undefined
      ? body.breakStart
        ? String(body.breakStart).trim()
        : null
      : existing.breakStart;
  const nextBreakEnd =
    body.breakEnd !== undefined
      ? body.breakEnd
        ? String(body.breakEnd).trim()
        : null
      : existing.breakEnd;
  const nextCommission =
    body.commissionPct !== undefined
      ? Number(body.commissionPct)
      : existing.commissionPct;

  if (
    body.workStart !== undefined ||
    body.workEnd !== undefined ||
    body.breakStart !== undefined ||
    body.breakEnd !== undefined ||
    body.commissionPct !== undefined
  ) {
    const scheduleError = validateBarberSchedule({
      workStart: nextWorkStart,
      workEnd: nextWorkEnd,
      breakStart: nextBreakStart,
      breakEnd: nextBreakEnd,
      commissionPct: nextCommission,
    });
    if (scheduleError) {
      return NextResponse.json({ error: scheduleError }, { status: 400 });
    }
    if (body.workStart !== undefined) data.workStart = nextWorkStart;
    if (body.workEnd !== undefined) data.workEnd = nextWorkEnd;
    if (body.breakStart !== undefined) data.breakStart = nextBreakStart;
    if (body.breakEnd !== undefined) data.breakEnd = nextBreakEnd;
    if (body.commissionPct !== undefined)
      data.commissionPct = Math.round(nextCommission);
  }

  if (body.workDays !== undefined) {
    const workDays = Array.isArray(body.workDays)
      ? body.workDays.map(Number).filter((d: number) => d >= 0 && d <= 6)
      : [];
    if (workDays.length === 0) {
      return NextResponse.json(
        { error: "Selecione pelo menos um dia de trabalho do profissional." },
        { status: 400 }
      );
    }
    data.workDaysJson = JSON.stringify(workDays);
  }
  if (body.active !== undefined) data.active = Boolean(body.active);

  const barber = await prisma.barber.update({
    where: { id },
    data,
  });

  return NextResponse.json({ barber });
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

  const apptCount = await prisma.appointment.count({
    where: { barberId: id },
  });

  if (apptCount > 0) {
    const barber = await prisma.barber.update({
      where: { id },
      data: { active: false },
    });
    return NextResponse.json({
      barber,
      softDeleted: true,
      message: "Barbeiro desativado pois possui agendamentos no histórico.",
    });
  }

  await prisma.$transaction([
    prisma.barberBlock.deleteMany({ where: { barberId: id } }),
    prisma.barber.delete({ where: { id } }),
  ]);

  return NextResponse.json({ deleted: true });
}
