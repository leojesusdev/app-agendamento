import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import { requireActiveSubscription } from "@/lib/subscription";
import { validateBarberSchedule } from "@/lib/validation";

export async function GET() {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription(session.barbershopId);
  if (blocked) return blocked;

  const barbers = await prisma.barber.findMany({
    where: { barbershopId: session.barbershopId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return NextResponse.json({ barbers });
}

export async function POST(req: NextRequest) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription(session.barbershopId);
  if (blocked) return blocked;

  const body = await req.json();
  const name = String(body.name || "").trim();
  const specialty = String(body.specialty || "").trim();
  const bio = String(body.bio || "").trim();
  const photoUrl = body.photoUrl ? String(body.photoUrl).trim() : null;
  const commissionPct =
    body.commissionPct === undefined || body.commissionPct === ""
      ? 0
      : Number(body.commissionPct);
  const workStart = String(body.workStart || "09:00").trim();
  const workEnd = String(body.workEnd || "19:00").trim();
  const breakStart = body.breakStart ? String(body.breakStart).trim() : null;
  const breakEnd = body.breakEnd ? String(body.breakEnd).trim() : null;
  const workDays = Array.isArray(body.workDays)
    ? body.workDays.map(Number).filter((d: number) => d >= 0 && d <= 6)
    : [1, 2, 3, 4, 5, 6];
  if (workDays.length === 0) {
    return NextResponse.json(
      { error: "Selecione pelo menos um dia de trabalho do profissional." },
      { status: 400 }
    );
  }

  if (name.length < 2) {
    return NextResponse.json(
      { error: "Informe o nome do profissional (mínimo 2 caracteres)." },
      { status: 400 }
    );
  }

  const scheduleError = validateBarberSchedule({
    workStart,
    workEnd,
    breakStart,
    breakEnd,
    commissionPct,
  });
  if (scheduleError) {
    return NextResponse.json({ error: scheduleError }, { status: 400 });
  }

  const count = await prisma.barber.count({
    where: { barbershopId: session.barbershopId },
  });
  const barber = await prisma.barber.create({
    data: {
      barbershopId: session.barbershopId,
      name,
      specialty,
      bio,
      photoUrl,
      commissionPct: Math.round(commissionPct),
      workStart,
      workEnd,
      breakStart,
      breakEnd,
      workDaysJson: JSON.stringify(workDays),
      active: true,
      sortOrder: count + 1,
    },
  });

  return NextResponse.json({ barber }, { status: 201 });
}
