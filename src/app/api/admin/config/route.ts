import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/tokens";
import { requireActiveSubscription } from "@/lib/subscription";
import { parseOpeningHours } from "@/lib/schedule";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription();
  if (blocked) return blocked;

  const config = await prisma.barbershopConfig.findUnique({
    where: { id: "default" },
  });

  if (!config) {
    return NextResponse.json({ error: "Configuração não encontrada." }, { status: 404 });
  }

  return NextResponse.json({
    config: {
      ...config,
      openingHours: parseOpeningHours(config.openingHoursJson),
      whatsappProvider: process.env.WHATSAPP_PROVIDER || "simulator",
    },
  });
}

export async function PATCH(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription();
  if (blocked) return blocked;

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (body.name !== undefined) data.name = String(body.name).trim();
  if (body.slogan !== undefined) data.slogan = String(body.slogan).trim();
  if (body.address !== undefined) data.address = String(body.address).trim();
  if (body.logoUrl !== undefined)
    data.logoUrl = body.logoUrl ? String(body.logoUrl).trim() : null;
  if (body.whatsappNumber !== undefined)
    data.whatsappNumber = String(body.whatsappNumber).replace(/\D/g, "");
  if (body.welcomeMessage !== undefined)
    data.welcomeMessage = String(body.welcomeMessage);
  if (body.cancelNoticeHours !== undefined)
    data.cancelNoticeHours = Math.max(0, Number(body.cancelNoticeHours) || 0);
  if (body.openingHours !== undefined)
    data.openingHoursJson = JSON.stringify(body.openingHours);

  const updated = await prisma.barbershopConfig.update({
    where: { id: "default" },
    data,
  });

  return NextResponse.json({
    config: {
      ...updated,
      openingHours: parseOpeningHours(updated.openingHoursJson),
    },
  });
}
