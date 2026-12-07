import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { approveSubscriptionPayment } from "@/lib/subscription";
import { fetchMercadoPagoPaymentStatus } from "@/lib/mercadopago";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const mpId =
      body?.data?.id ||
      req.nextUrl.searchParams.get("data.id") ||
      req.nextUrl.searchParams.get("id");

    if (!mpId) {
      return NextResponse.json({ received: true });
    }

    const mpPayment = await fetchMercadoPagoPaymentStatus(String(mpId));
    if (!mpPayment) {
      return NextResponse.json({ received: true });
    }

    if (mpPayment.status.toLowerCase() === "approved") {
      const localPayment = await prisma.subscriptionPayment.findFirst({
        where: {
          OR: [
            { externalId: String(mpId) },
            ...(mpPayment.externalReference
              ? [{ id: mpPayment.externalReference }]
              : []),
          ],
        },
      });

      if (localPayment) {
        await approveSubscriptionPayment(localPayment.id);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Mercado Pago webhook error:", error);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
