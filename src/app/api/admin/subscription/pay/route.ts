import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/tokens";
import {
  approveSubscriptionPayment,
  getEvaluatedSubscription,
  getOrCreateSubscription,
} from "@/lib/subscription";
import {
  createSubscriptionCharge,
  PaymentMethodType,
} from "@/lib/mercadopago";
import { getAppBaseUrl } from "@/lib/whatsapp";

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const method = String(body.method || "PIX").toUpperCase() as PaymentMethodType;
    if (!["PIX", "CREDIT_CARD", "DEBIT_CARD"].includes(method)) {
      return NextResponse.json(
        { error: "Forma de pagamento inválida. Use PIX, CREDIT_CARD ou DEBIT_CARD." },
        { status: 400 }
      );
    }

    const payerEmail = String(body.payerEmail || session.email).trim();
    const payerName = String(body.payerName || session.name).trim();
    const payerCpf = body.payerCpf ? String(body.payerCpf).trim() : undefined;
    const cardToken = body.cardToken ? String(body.cardToken).trim() : undefined;
    const paymentMethodId = body.paymentMethodId
      ? String(body.paymentMethodId).trim()
      : undefined;
    const rawCardNumber = body.cardNumber
      ? String(body.cardNumber).replace(/\D/g, "")
      : "";
    const cardLastFour = rawCardNumber ? rawCardNumber.slice(-4) : undefined;

    const sub = await getOrCreateSubscription();

    // Create initial pending payment record to get a stable internal ID as externalReference
    const draft = await prisma.subscriptionPayment.create({
      data: {
        subscriptionId: sub.id,
        amountCents: sub.amountCents,
        method,
        status: "PENDING",
        cardLastFour,
      },
    });

    const baseUrl = getAppBaseUrl(req.url);
    const result = await createSubscriptionCharge({
      amountCents: sub.amountCents,
      method,
      payerEmail,
      payerName,
      payerCpf,
      cardToken,
      cardLastFour,
      paymentMethodId,
      installments: 1,
      notificationUrl: `${baseUrl}/api/webhooks/mercadopago`,
      externalReference: draft.id,
    });

    const updated = await prisma.subscriptionPayment.update({
      where: { id: draft.id },
      data: {
        provider: result.provider,
        status: result.status,
        externalId: result.externalId,
        pixQrCode: result.pixQrCode || null,
        pixQrBase64: result.pixQrBase64 || null,
      },
    });

    if (result.status === "REJECTED") {
      return NextResponse.json(
        {
          error: result.errorMessage || "Pagamento recusado.",
          payment: updated,
        },
        { status: 400 }
      );
    }

    if (result.status === "APPROVED") {
      const approved = await approveSubscriptionPayment(updated.id);
      return NextResponse.json({
        payment: approved?.payment || updated,
        subscription: approved?.subscription,
        approved: true,
      });
    }

    return NextResponse.json({
      payment: updated,
      subscription: await getEvaluatedSubscription(),
      approved: false,
    });
  } catch (error) {
    console.error("Subscription pay error:", error);
    return NextResponse.json(
      { error: "Erro ao processar pagamento da assinatura." },
      { status: 500 }
    );
  }
}
