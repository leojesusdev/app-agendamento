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
      instanceName,
      webhookUrl,
      status: "not_configured",
    });
  }

  const status = await getEvolutionInstanceState(creds, instanceName);
  return NextResponse.json({
    configured: true,
    instanceName,
    webhookUrl,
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

  const instanceName = (
    String(body.instanceName || "").trim() ||
    barbershop.whatsappInstance ||
    barbershop.slug
  )
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-");

  const creds = resolveEvolutionCreds({
    whatsappApiUrl: body.whatsappApiUrl ?? barbershop.whatsappApiUrl,
    whatsappApiKey: body.whatsappApiKey ?? barbershop.whatsappApiKey,
  });

  if (!creds) {
    return NextResponse.json(
      {
        error:
          "Servidor Evolution API não configurado. Defina EVOLUTION_API_URL e EVOLUTION_API_KEY no servidor (ou informe na configuração avançada abaixo).",
      },
      { status: 400 }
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
      instanceName,
      webhookUrl,
      status,
    });
  }

  // Salva provedor como evolution e o nome da instância na barbearia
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
      { error: result.error || "Erro ao conectar com a Evolution API." },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    instanceName,
    webhookUrl,
    status: result.status,
    qrcodeBase64: result.qrcodeBase64 || null,
    pairingCode: result.pairingCode || null,
  });
}
