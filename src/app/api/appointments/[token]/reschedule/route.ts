import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  canModifyAppointment,
  getAvailableSlots,
  minutesToTime,
  parseClosedDates,
  parseOpeningHours,
  timeToMinutes,
} from "@/lib/schedule";
import { sendAppointmentConfirmation } from "@/lib/whatsapp";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await req.json();
    const date = String(body.date || "");
    const startTime = String(body.startTime || "");
    const requestedBarberId = body.barberId ? String(body.barberId) : undefined;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(startTime)) {
      return NextResponse.json(
        { error: "Selecione uma data e horário válidos." },
        { status: 400 }
      );
    }

    const appointment = await prisma.appointment.findUnique({
      where: { manageToken: token },
      include: { barber: true, services: true, barbershop: true },
    });

    if (!appointment || !appointment.barbershop) {
      return NextResponse.json(
        { error: "Agendamento não encontrado." },
        { status: 404 }
      );
    }

    const barbershop = appointment.barbershop;

    if (appointment.status !== "CONFIRMED") {
      return NextResponse.json(
        { error: "Apenas agendamentos confirmados podem ser reagendados." },
        { status: 400 }
      );
    }

    const mod = canModifyAppointment(
      appointment.date,
      appointment.startTime,
      barbershop.cancelNoticeHours
    );

    if (!mod.allowed) {
      return NextResponse.json(
        {
          error: `Reagendamentos pelo aplicativo são permitidos com até ${barbershop.cancelNoticeHours}h de antecedência.`,
        },
        { status: 400 }
      );
    }

    const barberId = requestedBarberId || appointment.barberId;

    const [barber, existingAppointments, blocks] = await Promise.all([
      prisma.barber.findFirst({
        where: { id: barberId, barbershopId: barbershop.id },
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

    if (!barber || !barber.active) {
      return NextResponse.json(
        { error: "Profissional indisponível." },
        { status: 404 }
      );
    }

    const availability = getAvailableSlots({
      date,
      totalDurationMin: appointment.totalDurationMin,
      slotDurationMin: barbershop.slotDurationMin,
      openingHours: parseOpeningHours(barbershop.openingHoursJson),
      closedDates: parseClosedDates(barbershop.closedDatesJson),
      barber,
      existingAppointments,
      blocks,
      excludeAppointmentId: appointment.id,
    });

    if (availability.closed || !availability.slots.includes(startTime)) {
      return NextResponse.json(
        { error: "O horário escolhido não está disponível." },
        { status: 409 }
      );
    }

    const endTime = minutesToTime(
      timeToMinutes(startTime) + appointment.totalDurationMin
    );

    const updated = await prisma.appointment.update({
      where: { id: appointment.id },
      data: {
        barberId,
        date,
        startTime,
        endTime,
      },
      include: { barber: true, services: true },
    });

    await sendAppointmentConfirmation({
      barbershopId: barbershop.id,
      barbershopSlug: barbershop.slug,
      customerName: updated.customerName,
      customerPhone: updated.customerPhone,
      barberName: updated.barber.name,
      date: updated.date,
      startTime: updated.startTime,
      endTime: updated.endTime,
      totalPriceCents: updated.totalPriceCents,
      totalDurationMin: updated.totalDurationMin,
      services: updated.services,
      manageToken: updated.manageToken,
      barbershopName: barbershop.name,
      barbershopAddress: barbershop.address,
      cancelNoticeHours: barbershop.cancelNoticeHours,
      requestUrl: req.url,
      isReschedule: true,
    });

    return NextResponse.json({ appointment: updated });
  } catch (error) {
    console.error("Reschedule appointment error:", error);
    return NextResponse.json(
      { error: "Erro ao reagendar." },
      { status: 500 }
    );
  }
}
