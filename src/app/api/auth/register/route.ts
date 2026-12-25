import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_OPENING_HOURS,
  getBarbershopPublicUrl,
} from "@/lib/tenant";
import { ADMIN_COOKIE_NAME, signAdminSession } from "@/lib/tokens";
import { addDaysToDateStr } from "@/lib/subscription";
import { getTodayDateBR } from "@/lib/schedule";
import { validateRegistrationFields } from "@/lib/validation";

// Rate-limit em memória por IP (máximo 5 cadastros a cada 15 minutos)
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const registerAttempts = new Map<string, number[]>();

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const prev = (registerAttempts.get(ip) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (prev.length >= RATE_LIMIT_MAX) {
    const oldest = prev[0];
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000)
    );
    registerAttempts.set(ip, prev);
    return { allowed: false, retryAfterSec };
  }
  prev.push(now);
  registerAttempts.set(ip, prev);
  return { allowed: true, retryAfterSec: 0 };
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Muitas tentativas de cadastro seguidas. Aguarde ${Math.ceil(
            rate.retryAfterSec / 60
          )} minuto(s) e tente novamente.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSec) },
        }
      );
    }

    const body = await req.json();
    const barbershopName = String(body.barbershopName || "").trim();
    const ownerName = String(body.ownerName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const rawWhatsapp = String(body.whatsappNumber || "");
    const address = String(body.address || "").trim();

    const validation = validateRegistrationFields({
      barbershopName,
      ownerName,
      email,
      password,
      whatsappNumber: rawWhatsapp,
      address,
    });

    if (!validation.valid) {
      const firstError =
        Object.values(validation.errors)[0] ||
        "Verifique os campos destacados antes de continuar.";
      return NextResponse.json(
        {
          error: firstError,
          fieldErrors: validation.errors,
        },
        { status: 400 }
      );
    }

    const { slug, normalizedWhatsapp } = validation;

    // Unicidade de nome (case-insensitive) e slug
    const existingBarbershop = await prisma.barbershop.findFirst({
      where: {
        OR: [
          { slug },
          { name: { equals: barbershopName, mode: "insensitive" } },
        ],
      },
      select: { id: true },
    });

    if (existingBarbershop) {
      const msg =
        "Já existe uma barbearia cadastrada com esse nome ou subdomínio. Escolha outro nome.";
      return NextResponse.json(
        {
          error: msg,
          fieldErrors: { barbershopName: msg },
        },
        { status: 409 }
      );
    }

    const existingUser = await prisma.adminUser.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      const msg = "Este e-mail já está cadastrado. Faça login no painel.";
      return NextResponse.json(
        {
          error: msg,
          fieldErrors: { email: msg },
        },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const trialEndsAt = addDaysToDateStr(getTodayDateBR(), 14);

    const result = await prisma.$transaction(async (tx) => {
      const barbershop = await tx.barbershop.create({
        data: {
          name: barbershopName,
          slug,
          slogan: "Agende seu horário online com praticidade.",
          address,
          whatsappNumber: normalizedWhatsapp,
          whatsappProvider: "evolution",
          welcomeMessage: `Olá! Bem-vindo à *${barbershopName}* 💈\n\nPara agendar seu horário online, acesse o link abaixo:\n\n{{LINK}}`,
          slotDurationMin: 15,
          cancelNoticeHours: 2,
          openingHoursJson: JSON.stringify(DEFAULT_OPENING_HOURS),
        },
      });

      const user = await tx.adminUser.create({
        data: {
          email,
          name: ownerName,
          passwordHash,
          role: "OWNER",
          barbershopId: barbershop.id,
        },
      });

      await tx.subscription.create({
        data: {
          barbershopId: barbershop.id,
          planName: "Plano Mensal Completo",
          amountCents: 4999,
          graceDays: 5,
          trialEndsAt,
          nextDueDate: trialEndsAt,
          lastPaidAt: null,
        },
      });

      await tx.barber.create({
        data: {
          barbershopId: barbershop.id,
          name: ownerName,
          specialty: "Corte & Barba",
          bio: `Profissional da ${barbershopName}.`,
          workStart: "09:00",
          workEnd: "19:00",
          breakStart: "12:00",
          breakEnd: "13:00",
          active: false,
          isExample: true,
          sortOrder: 1,
        },
      });

      await tx.service.createMany({
        data: [
          {
            barbershopId: barbershop.id,
            name: "Corte Masculino",
            description:
              "Corte tradicional ou degradê com acabamento na navalha.",
            priceCents: 4500,
            durationMin: 30,
            active: false,
            isExample: true,
            sortOrder: 1,
          },
          {
            barbershopId: barbershop.id,
            name: "Barba Completa",
            description: "Alinhamento e finalização com toalha quente.",
            priceCents: 3500,
            durationMin: 30,
            active: false,
            isExample: true,
            sortOrder: 2,
          },
        ],
      });

      return { barbershop, user };
    });

    const token = signAdminSession({
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      role: result.user.role,
      barbershopId: result.user.barbershopId,
    });

    const publicUrl = getBarbershopPublicUrl(result.barbershop.slug, req.url);

    const res = NextResponse.json(
      {
        user: {
          id: result.user.id,
          email: result.user.email,
          name: result.user.name,
          role: result.user.role,
          barbershopId: result.user.barbershopId,
        },
        barbershop: {
          id: result.barbershop.id,
          name: result.barbershop.name,
          slug: result.barbershop.slug,
          publicUrl,
        },
      },
      { status: 201 }
    );

    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Erro ao criar conta da barbearia." },
      { status: 500 }
    );
  }
}
