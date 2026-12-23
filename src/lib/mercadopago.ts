import crypto from "crypto";

export type PaymentMethodType = "PIX" | "CREDIT_CARD" | "DEBIT_CARD";

export interface CreatePaymentInput {
  amountCents: number;
  method: PaymentMethodType;
  payerEmail: string;
  payerName: string;
  payerCpf?: string;
  cardToken?: string;
  cardLastFour?: string;
  paymentMethodId?: string; // e.g., "visa", "master", "debvisa", "debmaster"
  installments?: number;
  notificationUrl?: string;
  externalReference: string;
}

export interface ProviderPaymentResult {
  provider: "mercadopago";
  status: "PENDING" | "APPROVED" | "REJECTED";
  externalId: string;
  pixQrCode?: string;
  pixQrBase64?: string;
  errorMessage?: string;
}

export function getPaymentProvider(): "mercadopago" {
  return "mercadopago";
}

export function isMercadoPagoConfigured(): boolean {
  return Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN?.trim());
}

export async function createSubscriptionCharge(
  input: CreatePaymentInput
): Promise<ProviderPaymentResult> {
  const amountFloat = Number((input.amountCents / 100).toFixed(2));
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();

  if (!accessToken) {
    return {
      provider: "mercadopago",
      status: "REJECTED",
      externalId: `mp_unconfigured_${Date.now()}`,
      errorMessage:
        "Pagamentos via Mercado Pago ainda não foram configurados no servidor (MERCADOPAGO_ACCESS_TOKEN ausente).",
    };
  }

  // Real Mercado Pago API (v1/payments)
  const idempotencyKey = crypto.randomUUID();

  const mpBody: Record<string, unknown> = {
    transaction_amount: amountFloat,
    description: "Assinatura Mensal — Corte Agendado",
    external_reference: input.externalReference,
    payer: {
      email: input.payerEmail,
      first_name: input.payerName.split(" ")[0] || "Cliente",
      last_name: input.payerName.split(" ").slice(1).join(" ") || "Corte Agendado",
      ...(input.payerCpf
        ? {
            identification: {
              type: "CPF",
              number: input.payerCpf.replace(/\D/g, ""),
            },
          }
        : {}),
    },
  };

  if (input.notificationUrl && !input.notificationUrl.includes("localhost")) {
    mpBody.notification_url = input.notificationUrl;
  }

  if (input.method === "PIX") {
    mpBody.payment_method_id = "pix";
  } else {
    if (!input.cardToken) {
      return {
        provider: "mercadopago",
        status: "REJECTED",
        externalId: `mp_err_${Date.now()}`,
        errorMessage:
          "Token do cartão não fornecido pelo SDK do Mercado Pago. Verifique MERCADOPAGO_PUBLIC_KEY.",
      };
    }
    mpBody.token = input.cardToken;
    mpBody.installments = input.method === "DEBIT_CARD" ? 1 : input.installments || 1;
    if (input.paymentMethodId) {
      mpBody.payment_method_id = input.paymentMethodId;
    }
  }

  const res = await fetch("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      "X-Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify(mpBody),
  });

  const data = await res.json();
  if (!res.ok) {
    return {
      provider: "mercadopago",
      status: "REJECTED",
      externalId: String(data?.id || `mp_fail_${Date.now()}`),
      errorMessage:
        data?.message || "Mercado Pago recusou a transação. Verifique os dados.",
    };
  }

  const mpStatus = String(data.status || "pending").toLowerCase();
  const status: "PENDING" | "APPROVED" | "REJECTED" =
    mpStatus === "approved"
      ? "APPROVED"
      : mpStatus === "rejected" || mpStatus === "cancelled"
      ? "REJECTED"
      : "PENDING";

  const txData = data?.point_of_interaction?.transaction_data;

  return {
    provider: "mercadopago",
    status,
    externalId: String(data.id),
    pixQrCode: txData?.qr_code || undefined,
    pixQrBase64: txData?.qr_code_base64 || undefined,
  };
}

export async function fetchMercadoPagoPaymentStatus(
  mpPaymentId: string
): Promise<{ status: string; externalReference?: string } | null> {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) return null;

  const res = await fetch(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(mpPaymentId)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  if (!res.ok) return null;
  const data = await res.json();
  return {
    status: String(data.status || ""),
    externalReference: data.external_reference
      ? String(data.external_reference)
      : undefined,
  };
}
