import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import { requireActiveSubscription } from "@/lib/subscription";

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
  const commissionPct = Math.min(
    100,
    Math.max(0, Math.round(Number(body.commissionPct) || 0))
  );
  const workStart = String(body.workStart || "09:00");
  const workEnd = String(body.workEnd || "19:00");
  const breakStart = body.breakStart ? String(body.breakStart) : null;
  const breakEnd = body.breakEnd ? String(body.breakEnd) : null;

  if (!name) {
    return NextResponse.json(
      { error: "Informe o nome do profissional." },
      { status: 400 }
    );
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
      commissionPct,
      workStart,
      workEnd,
      breakStart,
      breakEnd,
      active: true,
      sortOrder: count + 1,
    },
  });

  return NextResponse.json({ barber }, { status: 201 });
}
