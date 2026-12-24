import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import { requireActiveSubscription } from "@/lib/subscription";
import { sendAppointmentCancellation } from "@/lib/whatsapp";
import { isAppointmentInFutureBR } from "@/lib/schedule";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription(session.barbershopId);
  if (blocked) return blocked;

  const { id } = await context.params;
  const body = await req.json();
  const status = String(body.status || "");

  if (!["CONFIRMED", "COMPLETED", "CANCELED"].includes(status)) {
    return NextResponse.json({ error: "Status inválido." }, { status: 400 });
  }

  const existing = await prisma.appointment.findFirst({
    where: { id, barbershopId: session.barbershopId },
    include: { barber: true, barbershop: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Agendamento não encontrado." },
      { status: 404 }
    );
  }

  if (
    status === "COMPLETED" &&
    isAppointmentInFutureBR(existing.date, existing.startTime)
  ) {
    return NextResponse.json(
      {
        error:
          "Não é possível concluir um agendamento futuro antes da data e horário marcados.",
      },
      { status: 400 }
    );
  }

  const updated = await prisma.appointment.update({
    where: { id },
    data: { status },
    include: { barber: true, services: true },
  });

  if (status === "CANCELED" && existing.status !== "CANCELED") {
    await sendAppointmentCancellation({
      barbershopId: existing.barbershop.id,
      barbershopSlug: existing.barbershop.slug,
      customerName: updated.customerName,
      customerPhone: updated.customerPhone,
      barberName: updated.barber.name,
      date: updated.date,
      startTime: updated.startTime,
      barbershopName: existing.barbershop.name,
      requestUrl: req.url,
    });
  }

  return NextResponse.json({ appointment: updated });
}
