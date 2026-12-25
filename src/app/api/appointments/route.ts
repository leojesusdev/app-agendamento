import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getAvailableSlots,
  minutesToTime,
  normalizePhone,
  parseClosedDates,
  parseOpeningHours,
  timeToMinutes,
} from "@/lib/schedule";
import {
  generateManageToken,
  hashOpaqueToken,
  verifyBookingAccessToken,
} from "@/lib/tokens";
import { sendAppointmentConfirmation } from "@/lib/whatsapp";
import { requireActiveSubscription } from "@/lib/subscription";
import { validatePublicBookingCustomer } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit({
      scope: "booking:ip",
      key: ip,
      maxAttempts: 15,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      return NextResponse.json(
        {
          error: `Muitas tentativas de agendamento. Aguarde ${Math.ceil(ipLimit.retryAfterSec / 60)} minuto(s).`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(ipLimit.retryAfterSec) },
        }
      );
    }

    const body = await req.json();
    const customerName = String(body.customerName || "").trim();
    const bookingToken = body.bookingToken ? String(body.bookingToken).trim() : "";
    const rawPhone = body.customerPhone ? String(body.customerPhone) : "";
    const barberId = String(body.barberId || "");
    const date = String(body.date || "");
    const startTime = String(body.startTime || "");
    const serviceIds: string[] = Array.isArray(body.serviceIds)
      ? body.serviceIds.map(String)
      : [];

    // Validação rigorosa de nome (e de telefone quando não vier via token verificado)
    const customerCheck = validatePublicBookingCustomer({
      customerName,
      customerPhone: bookingToken ? undefined : rawPhone,
      requirePhone: !bookingToken,
    });
    if (!customerCheck.valid) {
      return NextResponse.json(
        {
          error:
            customerCheck.nameError ||
            customerCheck.phoneError ||
            "Dados de contato inválidos.",
        },
        { status: 400 }
      );
    }

    if (
      !barberId ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !/^\d{2}:\d{2}$/.test(startTime)
    ) {
      return NextResponse.json(
        { error: "Selecione profissional, data e horário válidos." },
        { status: 400 }
      );
    }

    if (serviceIds.length === 0) {
      return NextResponse.json(
        { error: "Selecione pelo menos um serviço." },
        { status: 400 }
      );
    }

    const barber = await prisma.barber.findUnique({
      where: { id: barberId },
      include: { barbershop: true },
    });

    if (!barber || !barber.active || !barber.barbershop) {
      return NextResponse.json(
        { error: "Profissional indisponível." },
        { status: 404 }
      );
    }

    const barbershop = barber.barbershop;

    const blockedRes = await requireActiveSubscription(barbershop.id);
    if (blockedRes) return blockedRes;

    // Se um bookingToken foi enviado, valida estritamente no servidor (uso único, expiração curta, vinculado à barbearia e cliente)
    let customerPhone = "";
    if (bookingToken) {
      const verified = await verifyBookingAccessToken({
        rawToken: bookingToken,
        barbershopId: barbershop.id,
      });
      if (!verified) {
        return NextResponse.json(
          {
            error:
              "Este link de agendamento expirou ou já foi utilizado. Solicite um novo link pelo WhatsApp.",
          },
          { status: 401 }
        );
      }
      customerPhone = verified.phone;
    } else {
      customerPhone = customerCheck.normalizedPhone || normalizePhone(rawPhone);
    }

    if (!customerPhone || customerPhone.length < 10 || customerPhone.length > 14) {
      return NextResponse.json(
        {
          error:
            "Informe um WhatsApp brasileiro válido com DDD (ex: (11) 99999-8888).",
        },
        { status: 400 }
      );
    }

    // Rate-limit por número de telefone no agendamento público
    const phoneLimit = checkRateLimit({
      scope: "booking:phone",
      key: `${barbershop.id}:${customerPhone}`,
      maxAttempts: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!phoneLimit.allowed) {
      return NextResponse.json(
        {
          error:
            "Limite de agendamentos recentes atingido para este número. Aguarde alguns minutos.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(phoneLimit.retryAfterSec) },
        }
      );
    }

    const [services, existingAppointments, blocks] = await Promise.all([
      prisma.service.findMany({
        where: {
          id: { in: serviceIds },
          barbershopId: barbershop.id,
          active: true,
        },
      }),
      prisma.appointment.findMany({
        where: { barberId, date, status: { not: "CANCELED" } },
        select: { id: true, startTime: true, endTime: true },
      }),
      prisma.barberBlock.findMany({
        where: { barberId, date },
        select: { startTime: true, endTime: true },
      }),
    ]);

    if (services.length !== serviceIds.length) {
      return NextResponse.json(
        { error: "Um ou mais serviços selecionados não estão disponíveis." },
        { status: 400 }
      );
    }

    const totalDurationMin = services.reduce((acc, s) => acc + s.durationMin, 0);
    const totalPriceCents = services.reduce((acc, s) => acc + s.priceCents, 0);
    const totalCostCents = services.reduce((acc, s) => acc + s.costCents, 0);
    const commissionPct = barber.commissionPct || 0;
    const commissionCents = Math.round((totalPriceCents * commissionPct) / 100);
    const netProfitCents = totalPriceCents - totalCostCents - commissionCents;

    const availability = getAvailableSlots({
      date,
      totalDurationMin,
      slotDurationMin: barbershop.slotDurationMin,
      openingHours: parseOpeningHours(barbershop.openingHoursJson),
      closedDates: parseClosedDates(barbershop.closedDatesJson),
      barber,
      existingAppointments,
      blocks,
    });

    if (availability.closed || !availability.slots.includes(startTime)) {
      return NextResponse.json(
        {
          error:
            "Este horário não está mais disponível para a duração selecionada. Escolha outro horário.",
        },
        { status: 409 }
      );
    }

    const endTime = minutesToTime(timeToMinutes(startTime) + totalDurationMin);
    const manageToken = generateManageToken();

    let appointment;
    try {
      appointment = await prisma.$transaction(async (tx) => {
        const created = await tx.appointment.create({
          data: {
            barbershopId: barbershop.id,
            manageToken,
            customerName,
            customerPhone,
            barberId,
            date,
            startTime,
            endTime,
            totalPriceCents,
            totalCostCents,
            commissionPct,
            commissionCents,
            netProfitCents,
            totalDurationMin,
            status: "CONFIRMED",
            services: {
              create: services.map((s) => ({
                serviceId: s.id,
                serviceName: s.name,
                priceCents: s.priceCents,
                costCents: s.costCents,
                durationMin: s.durationMin,
              })),
            },
          },
          include: {
            barber: true,
            services: true,
          },
        });

        if (bookingToken) {
          const now = new Date();
          const consumed = await tx.bookingAccessToken.updateMany({
            where: {
              tokenHash: hashOpaqueToken(bookingToken),
              barbershopId: barbershop.id,
              usedAt: null,
              revokedAt: null,
              expiresAt: { gt: now },
            },
            data: {
              usedAt: now,
              appointmentId: created.id,
            },
          });
          if (consumed.count !== 1) {
            throw new Error("BOOKING_TOKEN_CONSUMED");
          }
        }

        return created;
      });
    } catch (txErr) {
      if (txErr instanceof Error && txErr.message === "BOOKING_TOKEN_CONSUMED") {
        return NextResponse.json(
          {
            error:
              "Este link de agendamento expirou ou já foi utilizado. Solicite um novo link pelo WhatsApp.",
          },
          { status: 401 }
        );
      }
      throw txErr;
    }

    const confirmation = await sendAppointmentConfirmation({
      barbershopId: barbershop.id,
      barbershopSlug: barbershop.slug,
      customerName: appointment.customerName,
      customerPhone: appointment.customerPhone,
      barberName: appointment.barber.name,
      date: appointment.date,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      totalPriceCents: appointment.totalPriceCents,
      totalDurationMin: appointment.totalDurationMin,
      services: appointment.services,
      manageToken: appointment.manageToken,
      barbershopName: barbershop.name,
      barbershopAddress: barbershop.address,
      cancelNoticeHours: barbershop.cancelNoticeHours,
      requestUrl: req.url,
    });

    return NextResponse.json(
      {
        appointment,
        whatsappConfirmationSent: confirmation?.status === "DELIVERED",
        manageUrl: `/agendamento/${appointment.manageToken}`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create appointment error:", error);
    return NextResponse.json(
      { error: "Erro ao realizar agendamento." },
      { status: 500 }
    );
  }
}
