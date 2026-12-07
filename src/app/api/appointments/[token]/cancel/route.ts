import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canModifyAppointment } from "@/lib/schedule";
import { getAppBaseUrl, sendAppointmentCancellation } from "@/lib/whatsapp";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const [appointment, config] = await Promise.all([
      prisma.appointment.findUnique({
        where: { manageToken: token },
        include: { barber: true },
      }),
      prisma.barbershopConfig.findUnique({ where: { id: "default" } }),
    ]);

    if (!appointment || !config) {
      return NextResponse.json(
        { error: "Agendamento não encontrado." },
        { status: 404 }
      );
    }

    if (appointment.status !== "CONFIRMED") {
      return NextResponse.json(
        { error: "Este agendamento não pode mais ser cancelado." },
        { status: 400 }
      );
    }

    const mod = canModifyAppointment(
      appointment.date,
      appointment.startTime,
      config.cancelNoticeHours
    );

    if (!mod.allowed) {
      return NextResponse.json(
        {
          error: `Cancelamentos pelo aplicativo são permitidos com até ${config.cancelNoticeHours}h de antecedência. Entre em contato diretamente pelo WhatsApp da barbearia.`,
        },
        { status: 400 }
      );
    }

    const updated = await prisma.appointment.update({
      where: { id: appointment.id },
      data: { status: "CANCELED" },
      include: { barber: true, services: true },
    });

    await sendAppointmentCancellation({
      customerName: updated.customerName,
      customerPhone: updated.customerPhone,
      barberName: updated.barber.name,
      date: updated.date,
      startTime: updated.startTime,
      barbershopName: config.name,
      baseUrl: getAppBaseUrl(req.url),
    });

    return NextResponse.json({ appointment: updated });
  } catch (error) {
    console.error("Cancel appointment error:", error);
    return NextResponse.json(
      { error: "Erro ao cancelar agendamento." },
      { status: 500 }
    );
  }
}
