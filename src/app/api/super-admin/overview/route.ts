import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSuperAdminSession } from "@/lib/tokens";
import { evaluateSubscriptionStatus } from "@/lib/subscription";
import { getBarbershopPublicUrl } from "@/lib/tenant";

export async function GET(req: NextRequest) {
  const session = await getSuperAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acesso restrito ao Super Admin." },
      { status: 403 }
    );
  }

  const [barbershops, tickets] = await Promise.all([
    prisma.barbershop.findMany({
      include: {
        subscription: true,
        admins: {
          select: { id: true, name: true, email: true, role: true },
        },
        _count: {
          select: {
            barbers: true,
            services: true,
            appointments: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.supportTicket.findMany({
      include: {
        barbershop: {
          select: { id: true, name: true, slug: true },
        },
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  let totalTrial = 0;
  let totalActive = 0;
  let totalGrace = 0;
  let totalBlocked = 0;
  let estimatedMrrCents = 0;

  const items = barbershops.map((b) => {
    const evaluated = b.subscription
      ? evaluateSubscriptionStatus(b.subscription)
      : null;
    if (evaluated) {
      if (evaluated.status === "TRIAL") totalTrial += 1;
      else if (evaluated.status === "ACTIVE") {
        totalActive += 1;
        estimatedMrrCents += evaluated.amountCents;
      } else if (evaluated.status === "GRACE_PERIOD") {
        totalGrace += 1;
        estimatedMrrCents += evaluated.amountCents;
      } else if (evaluated.status === "BLOCKED") totalBlocked += 1;
    }

    return {
      id: b.id,
      name: b.name,
      slug: b.slug,
      publicUrl: getBarbershopPublicUrl(b.slug, req.url),
      active: b.active,
      whatsappProvider: b.whatsappProvider,
      createdAt: b.createdAt,
      owner: b.admins[0] || null,
      counts: b._count,
      subscription: evaluated,
    };
  });

  return NextResponse.json({
    metrics: {
      totalBarbershops: barbershops.length,
      totalTrial,
      totalActive,
      totalGrace,
      totalBlocked,
      estimatedMrrCents,
      openTickets: tickets.filter((t) => t.status === "OPEN").length,
    },
    barbershops: items,
    tickets,
  });
}
