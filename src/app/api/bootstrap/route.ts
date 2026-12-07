import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseOpeningHours, formatPhoneDisplay } from "@/lib/schedule";
import { verifyBookingToken } from "@/lib/tokens";

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("t");

    const [config, barbers, services] = await Promise.all([
      prisma.barbershopConfig.findUnique({ where: { id: "default" } }),
      prisma.barber.findMany({
        where: { active: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
      prisma.service.findMany({
        where: { active: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
    ]);

    if (!config) {
      return NextResponse.json(
        { error: "Configuração da barbearia não encontrada. Execute o seed." },
        { status: 500 }
      );
    }

    let whatsappSession: {
      verified: boolean;
      phoneDisplay: string;
      knownName: string | null;
    } | null = null;

    if (token) {
      const verified = verifyBookingToken(token);
      if (verified) {
        const lastAppt = await prisma.appointment.findFirst({
          where: { customerPhone: verified.phone },
          orderBy: { createdAt: "desc" },
          select: { customerName: true },
        });
        whatsappSession = {
          verified: true,
          phoneDisplay: formatPhoneDisplay(verified.phone),
          knownName: lastAppt?.customerName ?? null,
        };
      }
    }

    return NextResponse.json({
      config: {
        name: config.name,
        slogan: config.slogan,
        address: config.address,
        logoUrl: config.logoUrl,
        whatsappNumber: config.whatsappNumber,
        slotDurationMin: config.slotDurationMin,
        cancelNoticeHours: config.cancelNoticeHours,
        openingHours: parseOpeningHours(config.openingHoursJson),
      },
      barbers,
      services,
      whatsappSession,
    });
  } catch (error) {
    console.error("Bootstrap error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar dados da barbearia." },
      { status: 500 }
    );
  }
}
