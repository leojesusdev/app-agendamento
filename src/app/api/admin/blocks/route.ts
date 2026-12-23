import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import { requireActiveSubscription } from "@/lib/subscription";

export async function GET(req: NextRequest) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription(session.barbershopId);
  if (blocked) return blocked;

  const barberId = req.nextUrl.searchParams.get("barberId") || undefined;
  const blocks = await prisma.barberBlock.findMany({
    where: {
      barber: { barbershopId: session.barbershopId },
      ...(barberId ? { barberId } : {}),
    },
    include: { barber: { select: { id: true, name: true } } },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  return NextResponse.json({ blocks });
}

export async function POST(req: NextRequest) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription(session.barbershopId);
  if (blocked) return blocked;

  const body = await req.json();
  const barberId = String(body.barberId || "");
  const date = String(body.date || "");
  const startTime = String(body.startTime || "");
  const endTime = String(body.endTime || "");
  const reason = body.reason ? String(body.reason).trim() : null;

  if (!barberId || !date || !startTime || !endTime || startTime >= endTime) {
    return NextResponse.json(
      { error: "Informe profissional, data e intervalo válido (início < fim)." },
      { status: 400 }
    );
  }

  const barber = await prisma.barber.findFirst({
    where: { id: barberId, barbershopId: session.barbershopId },
    select: { id: true },
  });
  if (!barber) {
    return NextResponse.json(
      { error: "Profissional não encontrado." },
      { status: 404 }
    );
  }

  const block = await prisma.barberBlock.create({
    data: { barberId, date, startTime, endTime, reason },
    include: { barber: { select: { id: true, name: true } } },
  });

  return NextResponse.json({ block }, { status: 201 });
}
