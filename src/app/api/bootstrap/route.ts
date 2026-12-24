import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  parseClosedDates,
  parseOpeningHours,
  formatPhoneDisplay,
} from "@/lib/schedule";
import { verifyBookingAccessToken } from "@/lib/tokens";
import { extractSubdomainFromHost } from "@/lib/tenant";
import { getEvaluatedSubscription } from "@/lib/subscription";

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("t");
    const slugParam = req.nextUrl.searchParams.get("slug");
    const slug = (
      slugParam ||
      extractSubdomainFromHost(req.headers.get("host")) ||
      ""
    )
      .toLowerCase()
      .trim();

    if (!slug) {
      return NextResponse.json(
        { error: "Barbearia não informada." },
        { status: 400 }
      );
    }

    const barbershop = await prisma.barbershop.findUnique({
      where: { slug },
    });

    if (!barbershop) {
      return NextResponse.json(
        { error: "Barbearia não encontrada." },
        { status: 404 }
      );
    }

    if (!barbershop.active) {
      return NextResponse.json(
        { error: "Esta barbearia está temporariamente indisponível." },
        { status: 403 }
      );
    }

    const subscription = await getEvaluatedSubscription(barbershop.id);
    if (subscription.isBlocked) {
      return NextResponse.json(
        {
          error:
            "Agendamento temporariamente indisponível. Entre em contato com a barbearia.",
          code: "SUBSCRIPTION_BLOCKED",
        },
        { status: 402 }
      );
    }

    const [barbers, services] = await Promise.all([
      prisma.barber.findMany({
        where: { barbershopId: barbershop.id, active: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
      prisma.service.findMany({
        where: { barbershopId: barbershop.id, active: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
    ]);

    let whatsappSession: {
      verified: boolean;
      expiredOrInvalid?: boolean;
      phoneDisplay: string;
      knownName: string | null;
    } | null = null;

    if (token) {
      const verified = await verifyBookingAccessToken({
        rawToken: token,
        barbershopId: barbershop.id,
      });
      if (verified) {
        const lastAppt = await prisma.appointment.findFirst({
          where: {
            barbershopId: barbershop.id,
            customerPhone: verified.phone,
          },
          orderBy: { createdAt: "desc" },
          select: { customerName: true },
        });
        whatsappSession = {
          verified: true,
          phoneDisplay: formatPhoneDisplay(verified.phone),
          knownName: lastAppt?.customerName ?? null,
        };
      } else {
        whatsappSession = {
          verified: false,
          expiredOrInvalid: true,
          phoneDisplay: "",
          knownName: null,
        };
      }
    }

    return NextResponse.json({
      config: {
        id: barbershop.id,
        slug: barbershop.slug,
        name: barbershop.name,
        slogan: barbershop.slogan,
        address: barbershop.address,
        logoUrl: barbershop.logoUrl,
        whatsappNumber: barbershop.whatsappNumber,
        slotDurationMin: barbershop.slotDurationMin,
        cancelNoticeHours: barbershop.cancelNoticeHours,
        openingHours: parseOpeningHours(barbershop.openingHoursJson),
        closedDates: parseClosedDates(barbershop.closedDatesJson),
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
