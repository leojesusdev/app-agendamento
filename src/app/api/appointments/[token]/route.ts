import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canModifyAppointment, parseOpeningHours } from "@/lib/schedule";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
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
    const barbers = await prisma.barber.findMany({
      where: { barbershopId: barbershop.id, active: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });

    const modification = canModifyAppointment(
      appointment.date,
      appointment.startTime,
      barbershop.cancelNoticeHours
    );

    return NextResponse.json({
      appointment,
      canModify: appointment.status === "CONFIRMED" && modification.allowed,
      hoursRemaining: modification.hoursRemaining,
      config: {
        slug: barbershop.slug,
        name: barbershop.name,
        slogan: barbershop.slogan,
        address: barbershop.address,
        logoUrl: barbershop.logoUrl,
        whatsappNumber: barbershop.whatsappNumber,
        cancelNoticeHours: barbershop.cancelNoticeHours,
        openingHours: parseOpeningHours(barbershop.openingHoursJson),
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
