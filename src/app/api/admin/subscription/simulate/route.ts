import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import {
  addDaysToDateStr,
  approveSubscriptionPayment,
  getEvaluatedSubscription,
  getOrCreateSubscription,
} from "@/lib/subscription";
import { getTodayDateBR } from "@/lib/schedule";
import { getPaymentProvider } from "@/lib/mercadopago";

export async function POST(req: NextRequest) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  if (getPaymentProvider() !== "simulator") {
    return NextResponse.json(
      {
        error:
          "Simulação disponível apenas quando PAYMENT_PROVIDER=simulator.",
      },
      { status: 403 }
    );
  }

  const body = await req.json();
  const action = String(body.action || "");
  const today = getTodayDateBR();
  const sub = await getOrCreateSubscription(session.barbershopId);

  if (action === "approve_payment" && body.paymentId) {
    const payment = await prisma.subscriptionPayment.findFirst({
      where: { id: String(body.paymentId), subscriptionId: sub.id },
      select: { id: true },
    });
    if (!payment) {
      return NextResponse.json(
        { error: "Pagamento não encontrado." },
        { status: 404 }
      );
    }
    const result = await approveSubscriptionPayment(payment.id);
    return NextResponse.json(result);
  }

  if (action === "set_state") {
    const target = String(body.state || "ACTIVE");
    if (target === "TRIAL") {
      const trialEnd = addDaysToDateStr(today, 14);
      await prisma.subscription.update({
        where: { id: sub.id },
        data: { trialEndsAt: trialEnd, nextDueDate: trialEnd, lastPaidAt: null },
      });
    } else if (target === "GRACE_PERIOD") {
      await prisma.subscription.update({
        where: { id: sub.id },
        data: {
          nextDueDate: addDaysToDateStr(today, -2),
          lastPaidAt: new Date(),
        },
      });
    } else if (target === "BLOCKED") {
      await prisma.subscription.update({
        where: { id: sub.id },
        data: {
          nextDueDate: addDaysToDateStr(today, -6),
          trialEndsAt: addDaysToDateStr(today, -1),
          lastPaidAt: null,
        },
      });
    } else {
      await prisma.subscription.update({
        where: { id: sub.id },
        data: {
          nextDueDate: addDaysToDateStr(today, 30),
          lastPaidAt: new Date(),
        },
      });
    }

    return NextResponse.json({
      subscription: await getEvaluatedSubscription(session.barbershopId),
    });
  }

  return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
}
