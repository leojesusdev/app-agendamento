import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_OPENING_HOURS,
  getBarbershopPublicUrl,
  isValidSlug,
  slugifyBarbershopName,
} from "@/lib/tenant";
import { ADMIN_COOKIE_NAME, signAdminSession } from "@/lib/tokens";
import { addDaysToDateStr } from "@/lib/subscription";
import { getTodayDateBR, normalizePhone } from "@/lib/schedule";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const barbershopName = String(body.barbershopName || "").trim();
    const ownerName = String(body.ownerName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const whatsappNumber = normalizePhone(String(body.whatsappNumber || ""));
    const address = String(body.address || "").trim();

    if (barbershopName.length < 3) {
      return NextResponse.json(
        { error: "O nome da barbearia deve ter pelo menos 3 caracteres." },
        { status: 400 }
      );
    }

    if (ownerName.length < 2) {
      return NextResponse.json(
        { error: "Informe o seu nome." },
        { status: 400 }
      );
    }

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Informe um e-mail válido." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "A senha deve ter pelo menos 6 caracteres." },
        { status: 400 }
      );
    }

    const slug = slugifyBarbershopName(barbershopName);
    if (!isValidSlug(slug)) {
      return NextResponse.json(
        {
          error:
            "Esse nome gera um subdomínio inválido ou reservado. Escolha outro nome para a barbearia.",
        },
        { status: 400 }
      );
    }

    // Unicidade de nome (case-insensitive) e slug
    const existingBarbershop = await prisma.barbershop.findFirst({
      where: {
        OR: [
          { slug },
          { name: { equals: barbershopName, mode: "insensitive" } },
        ],
      },
      select: { id: true, name: true, slug: true },
    });

    if (existingBarbershop) {
      return NextResponse.json(
        {
          error:
            "Já existe uma barbearia cadastrada com esse nome ou subdomínio. Escolha outro nome.",
        },
        { status: 409 }
      );
    }

    const existingUser = await prisma.adminUser.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Este e-mail já está cadastrado. Faça login no painel." },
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
          whatsappNumber,
          whatsappProvider: "simulator",
          welcomeMessage: `Olá! Bem-vindo à *${barbershopName}* 💈\n\nPara agendar seu horário online, acesse o link abaixo:\n\n{{LINK}}`,
          slotDurationMin: 30,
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

      // Cria 1 barbeiro e 2 serviços iniciais para a barbearia já poder testar o agendamento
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
          sortOrder: 1,
        },
      });

      await tx.service.createMany({
        data: [
          {
            barbershopId: barbershop.id,
            name: "Corte Masculino",
            description: "Corte tradicional ou degradê com acabamento na navalha.",
            priceCents: 4500,
            durationMin: 30,
            sortOrder: 1,
          },
          {
            barbershopId: barbershop.id,
            name: "Barba Completa",
            description: "Alinhamento e finalização com toalha quente.",
            priceCents: 3500,
            durationMin: 30,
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
