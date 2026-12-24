import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import { requireActiveSubscription } from "@/lib/subscription";
import { getAppBaseUrl } from "@/lib/whatsapp";
import {
  connectEvolutionInstance,
  getEvolutionInstanceState,
  logoutEvolutionInstance,
  resolveEvolutionCreds,
} from "@/lib/evolution";

export async function GET(req: NextRequest) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription(session.barbershopId);
  if (blocked) return blocked;

  const barbershop = await prisma.barbershop.findUnique({
    where: { id: session.barbershopId },
    select: {
      slug: true,
      whatsappProvider: true,
      whatsappApiUrl: true,
      whatsappApiKey: true,
      whatsappInstance: true,
    },
  });

  if (!barbershop) {
    return NextResponse.json(
      { error: "Barbearia não encontrada." },
      { status: 404 }
    );
  }

  const instanceName = barbershop.whatsappInstance || barbershop.slug;
  const webhookBase = (
    process.env.EVOLUTION_WEBHOOK_BASE_URL || getAppBaseUrl(req.url)
  ).replace(/\/$/, "");
  const webhookUrl = `${webhookBase}/api/whatsapp/webhook?slug=${barbershop.slug}`;
  const creds = resolveEvolutionCreds(barbershop);

  if (!creds) {
    return NextResponse.json({
      configured: false,
      status: "not_configured",
    });
  }

  const status = await getEvolutionInstanceState(creds, instanceName);
  return NextResponse.json({
    configured: true,
    status,
  });
}

export async function POST(req: NextRequest) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription(session.barbershopId);
  if (blocked) return blocked;

  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "connect");

  const barbershop = await prisma.barbershop.findUnique({
    where: { id: session.barbershopId },
    select: {
      id: true,
      slug: true,
      whatsappApiUrl: true,
      whatsappApiKey: true,
      whatsappInstance: true,
    },
  });

  if (!barbershop) {
    return NextResponse.json(
      { error: "Barbearia não encontrada." },
      { status: 404 }
    );
  }

  const instanceName = (barbershop.whatsappInstance || barbershop.slug)
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-");

  const creds = resolveEvolutionCreds({
    whatsappApiUrl: barbershop.whatsappApiUrl,
    whatsappApiKey: barbershop.whatsappApiKey,
  });

  if (!creds) {
    return NextResponse.json(
      {
        error:
          "Integração de WhatsApp indisponível no momento. Entre em contato com o suporte.",
      },
      { status: 503 }
    );
  }

  const webhookBase = (
    process.env.EVOLUTION_WEBHOOK_BASE_URL || getAppBaseUrl(req.url)
  ).replace(/\/$/, "");
  const webhookUrl = `${webhookBase}/api/whatsapp/webhook?slug=${barbershop.slug}`;

  if (action === "disconnect") {
    await logoutEvolutionInstance(creds, instanceName);
    const status = await getEvolutionInstanceState(creds, instanceName);
    return NextResponse.json({
      ok: true,
      status,
    });
  }

  // Salva provedor padrão e nome interno da instância na barbearia
  await prisma.barbershop.update({
    where: { id: barbershop.id },
    data: {
      whatsappProvider: "evolution",
      whatsappInstance: instanceName,
    },
  });

  const result = await connectEvolutionInstance({
    creds,
    instanceName,
    webhookUrl,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: "Não foi possível gerar o QR Code no momento. Tente novamente em instantes." },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    status: result.status,
    qrcodeBase64: result.qrcodeBase64 || null,
    pairingCode: result.pairingCode || null,
  });
}
