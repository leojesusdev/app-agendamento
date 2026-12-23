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

  const services = await prisma.service.findMany({
    where: { barbershopId: session.barbershopId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return NextResponse.json({ services });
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
  const description = String(body.description || "").trim();
  const priceCents = Math.max(0, Math.round(Number(body.priceCents) || 0));
  const costCents = Math.max(0, Math.round(Number(body.costCents) || 0));
  const durationMin = Math.max(30, Number(body.durationMin) || 30);

  if (!name) {
    return NextResponse.json(
      { error: "Informe o nome do serviço." },
      { status: 400 }
    );
  }

  const count = await prisma.service.count({
    where: { barbershopId: session.barbershopId },
  });
  const service = await prisma.service.create({
    data: {
      barbershopId: session.barbershopId,
      name,
      description,
      priceCents,
      costCents,
      durationMin,
      active: true,
      sortOrder: count + 1,
    },
  });

  return NextResponse.json({ service }, { status: 201 });
}
