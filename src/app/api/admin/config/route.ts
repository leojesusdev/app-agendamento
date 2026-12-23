import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import { requireActiveSubscription } from "@/lib/subscription";
import { parseOpeningHours } from "@/lib/schedule";
import { getBarbershopPublicUrl } from "@/lib/tenant";
import { validateWhatsAppInput } from "@/lib/validation";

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
    config: {
      ...config,
      openingHours: parseOpeningHours(config.openingHoursJson),
      publicUrl: getBarbershopPublicUrl(config.slug, req.url),
    },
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

  // WhatsApp individual da barbearia
  if (body.whatsappProvider !== undefined) {
    const p = String(body.whatsappProvider).toLowerCase();
    if (["simulator", "evolution", "meta"].includes(p)) {
      data.whatsappProvider = p;
    }
  }
  if (body.whatsappApiUrl !== undefined)
    data.whatsappApiUrl = body.whatsappApiUrl
      ? String(body.whatsappApiUrl).trim()
      : null;
  if (body.whatsappApiKey !== undefined)
    data.whatsappApiKey = body.whatsappApiKey
      ? String(body.whatsappApiKey).trim()
      : null;
  if (body.whatsappInstance !== undefined)
    data.whatsappInstance = body.whatsappInstance
      ? String(body.whatsappInstance).trim()
      : null;
  if (body.whatsappMetaToken !== undefined)
    data.whatsappMetaToken = body.whatsappMetaToken
      ? String(body.whatsappMetaToken).trim()
      : null;
  if (body.whatsappMetaPhoneId !== undefined)
    data.whatsappMetaPhoneId = body.whatsappMetaPhoneId
      ? String(body.whatsappMetaPhoneId).trim()
      : null;

  const updated = await prisma.barbershop.update({
    where: { id: session.barbershopId },
    data,
  });

  return NextResponse.json({
    config: {
      ...updated,
      openingHours: parseOpeningHours(updated.openingHoursJson),
      publicUrl: getBarbershopPublicUrl(updated.slug, req.url),
    },
  });
}
