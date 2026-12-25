import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import { requireActiveSubscription } from "@/lib/subscription";
import { parseClosedDates, parseOpeningHours } from "@/lib/schedule";
import { getBarbershopPublicUrl } from "@/lib/tenant";
import { validateWhatsAppInput } from "@/lib/validation";

function sanitizeConfigForTenant<
  T extends {
    openingHoursJson: string;
    closedDatesJson?: string | null;
    slug: string;
    whatsappApiKey?: string | null;
    whatsappApiUrl?: string | null;
    whatsappInstance?: string | null;
    whatsappMetaToken?: string | null;
    whatsappMetaPhoneId?: string | null;
  },
>(config: T, reqUrl: string) {
  const {
    whatsappApiKey: _k,
    whatsappApiUrl: _u,
    whatsappInstance: _i,
    whatsappMetaToken: _mt,
    whatsappMetaPhoneId: _mp,
    ...safe
  } = config;
  void _k;
  void _u;
  void _i;
  void _mt;
  void _mp;
  const whatsappConnected = Boolean(
    (config.whatsappInstance && config.whatsappApiUrl) ||
      (config.whatsappMetaToken && config.whatsappMetaPhoneId)
  );
  return {
    ...safe,
    whatsappConnected,
    openingHours: parseOpeningHours(config.openingHoursJson),
    closedDates: parseClosedDates(config.closedDatesJson),
    publicUrl: getBarbershopPublicUrl(config.slug, reqUrl),
  };
}

export async function GET(req: NextRequest) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription(session.barbershopId);
  if (blocked) return blocked;

  const config = await prisma.barbershop.findUnique({
    where: { id: session.barbershopId },
  });

  if (!config) {
    return NextResponse.json(
      { error: "Configuração não encontrada." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    config: sanitizeConfigForTenant(config, req.url),
  });
}

export async function PATCH(req: NextRequest) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription(session.barbershopId);
  if (blocked) return blocked;

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (body.name !== undefined) {
    const newName = String(body.name).trim();
    if (newName.length >= 3) {
      const conflict = await prisma.barbershop.findFirst({
        where: {
          id: { not: session.barbershopId },
          name: { equals: newName, mode: "insensitive" },
        },
        select: { id: true },
      });
      if (conflict) {
        return NextResponse.json(
          { error: "Já existe outra barbearia cadastrada com esse nome." },
          { status: 409 }
        );
      }
      data.name = newName;
    }
  }
  if (body.slogan !== undefined) data.slogan = String(body.slogan).trim();
  if (body.address !== undefined) data.address = String(body.address).trim();
  if (body.logoUrl !== undefined)
    data.logoUrl = body.logoUrl ? String(body.logoUrl).trim() : null;
  if (body.whatsappNumber !== undefined) {
    const waCheck = validateWhatsAppInput(String(body.whatsappNumber || ""));
    if (!waCheck.valid) {
      return NextResponse.json(
        { error: waCheck.error || "Número de WhatsApp inválido." },
        { status: 400 }
      );
    }
    data.whatsappNumber = waCheck.normalized;
  }
  if (body.welcomeMessage !== undefined)
    data.welcomeMessage = String(body.welcomeMessage);
  if (body.cancelNoticeHours !== undefined) {
    const rawHours = Number(body.cancelNoticeHours);
    if (!Number.isFinite(rawHours) || rawHours < 0 || rawHours > 168) {
      return NextResponse.json(
        {
          error:
            "A antecedência mínima para cancelamento deve ser um número entre 0 e 168 horas.",
        },
        { status: 400 }
      );
    }
    data.cancelNoticeHours = Math.round(rawHours);
  }
  if (body.openingHours !== undefined)
    data.openingHoursJson = JSON.stringify(body.openingHours);
  if (body.closedDates !== undefined) {
    const normalizedClosed = parseClosedDates(JSON.stringify(body.closedDates));
    data.closedDatesJson = JSON.stringify(normalizedClosed);
  }

  const updated = await prisma.barbershop.update({
    where: { id: session.barbershopId },
    data,
  });

  return NextResponse.json({
    config: sanitizeConfigForTenant(updated, req.url),
  });
}
