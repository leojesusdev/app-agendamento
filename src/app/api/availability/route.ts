import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAvailableSlots, parseOpeningHours } from "@/lib/schedule";

export async function GET(req: NextRequest) {
  try {
    const barberId = req.nextUrl.searchParams.get("barberId");
    const date = req.nextUrl.searchParams.get("date");
    const durationMinParam = req.nextUrl.searchParams.get("durationMin");
    const excludeAppointmentId =
      req.nextUrl.searchParams.get("excludeAppointmentId") || undefined;

    if (!barberId || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: "Parâmetros barberId e date (YYYY-MM-DD) são obrigatórios." },
        { status: 400 }
      );
    }

    const totalDurationMin = Math.max(30, Number(durationMinParam) || 30);

    const [config, barber, existingAppointments, blocks] = await Promise.all([
      prisma.barbershopConfig.findUnique({ where: { id: "default" } }),
      prisma.barber.findUnique({ where: { id: barberId } }),
      prisma.appointment.findMany({
        where: {
          barberId,
          date,
          status: { not: "CANCELED" },
        },
        select: { id: true, startTime: true, endTime: true },
      }),
      prisma.barberBlock.findMany({
        where: { barberId, date },
        select: { startTime: true, endTime: true },
      }),
    ]);

    if (!config || !barber || !barber.active) {
      return NextResponse.json(
        { error: "Profissional ou configuração não encontrados." },
        { status: 404 }
      );
    }

    const result = getAvailableSlots({
      date,
      totalDurationMin,
      slotDurationMin: config.slotDurationMin,
      openingHours: parseOpeningHours(config.openingHoursJson),
      barber,
      existingAppointments,
      blocks,
      excludeAppointmentId,
    });

    return NextResponse.json({
      date,
      barberId,
      totalDurationMin,
      ...result,
    });
  } catch (error) {
    console.error("Availability error:", error);
    return NextResponse.json(
      { error: "Erro ao consultar horários disponíveis." },
      { status: 500 }
    );
  }
}
