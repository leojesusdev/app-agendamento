import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canModifyAppointment, parseOpeningHours } from "@/lib/schedule";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const [appointment, config, barbers] = await Promise.all([
      prisma.appointment.findUnique({
        where: { manageToken: token },
        include: { barber: true, services: true },
      }),
      prisma.barbershopConfig.findUnique({ where: { id: "default" } }),
      prisma.barber.findMany({
        where: { active: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
    ]);

    if (!appointment || !config) {
      return NextResponse.json(
        { error: "Agendamento não encontrado." },
        { status: 404 }
      );
    }

    const modification = canModifyAppointment(
      appointment.date,
      appointment.startTime,
      config.cancelNoticeHours
    );

    return NextResponse.json({
      appointment,
      canModify: appointment.status === "CONFIRMED" && modification.allowed,
      hoursRemaining: modification.hoursRemaining,
      config: {
        name: config.name,
        slogan: config.slogan,
        address: config.address,
        logoUrl: config.logoUrl,
        whatsappNumber: config.whatsappNumber,
        cancelNoticeHours: config.cancelNoticeHours,
        openingHours: parseOpeningHours(config.openingHoursJson),
      },
      barbers,
    });
  } catch (error) {
    console.error("Get appointment by token error:", error);
    return NextResponse.json(
      { error: "Erro ao consultar agendamento." },
      { status: 500 }
    );
  }
}
