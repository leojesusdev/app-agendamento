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
  const rawPrice = Number(body.priceCents);
  const rawCost = body.costCents === undefined ? 0 : Number(body.costCents);
  const durationMin = Math.round(Number(body.durationMin) || 30);
  if (durationMin < 5 || durationMin > 240 || durationMin % 5 !== 0) {
    return NextResponse.json(
      { error: "A duração deve ser entre 5 e 240 minutos, em múltiplos de 5 (ex: 15, 30, 45)." },
      { status: 400 }
    );
  }

  if (name.length < 2) {
    return NextResponse.json(
      { error: "Informe o nome do serviço (mínimo 2 caracteres)." },
      { status: 400 }
    );
  }

  if (!Number.isFinite(rawPrice) || Math.round(rawPrice) <= 0) {
    return NextResponse.json(
      { error: "O preço do serviço deve ser maior que zero (ex: R$ 45,00)." },
      { status: 400 }
    );
  }

  if (!Number.isFinite(rawCost) || Math.round(rawCost) < 0) {
    return NextResponse.json(
      { error: "O custo do serviço não pode ser negativo." },
      { status: 400 }
    );
  }

  const duplicate = await prisma.service.findFirst({
    where: {
      barbershopId: session.barbershopId,
      name: { equals: name, mode: "insensitive" },
    },
    select: { id: true },
  });

  if (duplicate) {
    return NextResponse.json(
      { error: "Já existe um serviço cadastrado com esse nome." },
      { status: 409 }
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
      priceCents: Math.round(rawPrice),
      costCents: Math.round(rawCost),
      durationMin,
      active: true,
      sortOrder: count + 1,
    },
  });

  return NextResponse.json({ service }, { status: 201 });
}
