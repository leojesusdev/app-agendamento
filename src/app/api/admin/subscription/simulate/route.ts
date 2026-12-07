import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/tokens";
import {
  addDaysToDateStr,
  approveSubscriptionPayment,
  getEvaluatedSubscription,
} from "@/lib/subscription";
import { getTodayDateBR } from "@/lib/schedule";
import { getPaymentProvider } from "@/lib/mercadopago";

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  if (getPaymentProvider() !== "simulator") {
    return NextResponse.json(
      { error: "Simulação disponível apenas quando PAYMENT_PROVIDER=simulator." },
      { status: 403 }
    );
  }

  const body = await req.json();
  const action = String(body.action || "");
  const today = getTodayDateBR();

  if (action === "approve_payment" && body.paymentId) {
    const result = await approveSubscriptionPayment(String(body.paymentId));
    if (!result) {
      return NextResponse.json(
        { error: "Pagamento não encontrado." },
        { status: 404 }
      );
    }
    return NextResponse.json(result);
  }

  if (action === "set_state") {
    const target = String(body.state || "ACTIVE");
    let nextDueDate = addDaysToDateStr(today, 30);
    if (target === "GRACE_PERIOD") {
      // Vencido há 2 dias (restam 3 dias antes do bloqueio)
      nextDueDate = addDaysToDateStr(today, -2);
    } else if (target === "BLOCKED") {
      // Vencido há 6 dias (passou dos 5 dias de carência)
      nextDueDate = addDaysToDateStr(today, -6);
    }

    await prisma.subscription.update({
      where: { id: "default" },
      data: { nextDueDate },
    });

    return NextResponse.json({
      subscription: await getEvaluatedSubscription(),
    });
  }

  return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
}
