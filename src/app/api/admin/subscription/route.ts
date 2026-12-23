import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import { getEvaluatedSubscription } from "@/lib/subscription";
import { getPaymentProvider } from "@/lib/mercadopago";

export async function GET() {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const subscription = await getEvaluatedSubscription(session.barbershopId);
  const payments = await prisma.subscriptionPayment.findMany({
    where: { subscriptionId: subscription.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return NextResponse.json({
    subscription,
    payments,
    provider: getPaymentProvider(),
    mercadoPagoPublicKey: process.env.MERCADOPAGO_PUBLIC_KEY || "",
  });
}
