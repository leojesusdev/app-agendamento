import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/tokens";
import { getEvaluatedSubscription } from "@/lib/subscription";
import { getPaymentProvider } from "@/lib/mercadopago";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const [subscription, payments] = await Promise.all([
    getEvaluatedSubscription(),
    prisma.subscriptionPayment.findMany({
      where: { subscriptionId: "default" },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  return NextResponse.json({
    subscription,
    payments,
    provider: getPaymentProvider(),
    mercadoPagoPublicKey: process.env.MERCADOPAGO_PUBLIC_KEY || "",
  });
}
