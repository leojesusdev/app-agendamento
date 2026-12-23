import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSuperAdminSession } from "@/lib/tokens";
import { addDaysToDateStr, getOrCreateSubscription } from "@/lib/subscription";
import { getTodayDateBR } from "@/lib/schedule";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSuperAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acesso restrito ao Super Admin." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = await req.json();

  const barbershop = await prisma.barbershop.findUnique({ where: { id } });
  if (!barbershop) {
    return NextResponse.json(
      { error: "Barbearia não encontrada." },
      { status: 404 }
    );
  }

  if (body.active !== undefined) {
    await prisma.barbershop.update({
      where: { id },
      data: { active: Boolean(body.active) },
    });
  }

  if (body.extendDays !== undefined) {
    const days = Math.max(
      1,
      Math.min(365, Math.round(Number(body.extendDays) || 14))
    );
    const sub = await getOrCreateSubscription(id);
    const today = getTodayDateBR();
    const base = sub.nextDueDate > today ? sub.nextDueDate : today;
    const newDue = addDaysToDateStr(base, days);

    await prisma.subscription.update({
      where: { id: sub.id },
      data: {
        nextDueDate: newDue,
        trialEndsAt: sub.lastPaidAt ? sub.trialEndsAt : newDue,
      },
    });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSuperAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acesso restrito ao Super Admin." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const barbershop = await prisma.barbershop.findUnique({
    where: { id },
    select: { id: true, name: true },
  });

  if (!barbershop) {
    return NextResponse.json(
      { error: "Barbearia não encontrada." },
      { status: 404 }
    );
  }

  try {
    // Exclui registros filhos na ordem correta para evitar violação de FK
    // (Appointment -> Barber e AppointmentService -> Service)
    await prisma.$transaction(async (tx) => {
      await tx.appointmentService.deleteMany({
        where: { appointment: { barbershopId: id } },
      });
      await tx.appointment.deleteMany({ where: { barbershopId: id } });
      await tx.barberBlock.deleteMany({
        where: { barber: { barbershopId: id } },
      });
      await tx.barber.deleteMany({ where: { barbershopId: id } });
      await tx.service.deleteMany({ where: { barbershopId: id } });
      await tx.whatsAppMessage.deleteMany({ where: { barbershopId: id } });
      await tx.supportMessage.deleteMany({
        where: { ticket: { barbershopId: id } },
      });
      await tx.supportTicket.deleteMany({ where: { barbershopId: id } });
      await tx.adminUser.deleteMany({ where: { barbershopId: id } });
      await tx.subscriptionPayment.deleteMany({
        where: { subscription: { barbershopId: id } },
      });
      await tx.subscription.deleteMany({ where: { barbershopId: id } });
      await tx.barbershop.delete({ where: { id } });
    });

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error("Delete barbershop error:", error);
    return NextResponse.json(
      { error: "Erro ao excluir a barbearia do banco de dados." },
      { status: 500 }
    );
  }
}
