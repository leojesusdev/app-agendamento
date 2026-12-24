import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSuperAdminSession } from "@/lib/tokens";
import { validateWhatsAppInput } from "@/lib/validation";

export async function GET() {
  const session = await getSuperAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const rows = await prisma.platformSetting.findMany({
    where: { key: { in: ["support_whatsapp", "support_email"] } },
  });
  const map = new Map(rows.map((r) => [r.key, r.value]));

  const envWa = (process.env.SUPPORT_WHATSAPP || "").replace(/\D/g, "");
  const cleanEnvWa = envWa === "5511999990000" ? "" : envWa;

  return NextResponse.json({
    supportWhatsapp: map.get("support_whatsapp") ?? cleanEnvWa,
    supportEmail:
      map.get("support_email") ??
      process.env.SUPPORT_EMAIL ??
      "suporte@corteagendado.com.br",
  });
}

export async function PATCH(req: NextRequest) {
  const session = await getSuperAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const rawWa = String(body.supportWhatsapp ?? "").trim();
  const rawEmail = String(body.supportEmail ?? "").trim().toLowerCase();

  let normalizedWa = "";
  if (rawWa) {
    const waCheck = validateWhatsAppInput(rawWa);
    if (!waCheck.valid) {
      return NextResponse.json(
        { error: waCheck.error || "WhatsApp de suporte inválido." },
        { status: 400 }
      );
    }
    normalizedWa = waCheck.normalized;
  }

  if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail)) {
    return NextResponse.json(
      { error: "Informe um e-mail de suporte válido." },
      { status: 400 }
    );
  }

  await prisma.$transaction([
    prisma.platformSetting.upsert({
      where: { key: "support_whatsapp" },
      update: { value: normalizedWa },
      create: { key: "support_whatsapp", value: normalizedWa },
    }),
    prisma.platformSetting.upsert({
      where: { key: "support_email" },
      update: { value: rawEmail },
      create: { key: "support_email", value: rawEmail },
    }),
  ]);

  return NextResponse.json({
    ok: true,
    supportWhatsapp: normalizedWa,
    supportEmail: rawEmail,
  });
}
