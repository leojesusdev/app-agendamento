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

  const date = req.nextUrl.searchParams.get("date") || undefined;
  const barberId = req.nextUrl.searchParams.get("barberId") || undefined;
  const status = req.nextUrl.searchParams.get("status") || undefined;
  const from = req.nextUrl.searchParams.get("from") || undefined;

  const where: Record<string, unknown> = {
    barbershopId: session.barbershopId,
  };
  if (date) where.date = date;
  else if (from) where.date = { gte: from };
  if (barberId && barberId !== "all") where.barberId = barberId;
  if (status && status !== "all") where.status = status;

  const appointments = await prisma.appointment.findMany({
    where,
    include: {
      barber: true,
      services: true,
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  return NextResponse.json({ appointments });
}
