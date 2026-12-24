import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { getCurrentMinutesBR, getTodayDateBR } from "./schedule";

export type SubscriptionStatus = "TRIAL" | "ACTIVE" | "GRACE_PERIOD" | "BLOCKED";

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function diffCalendarDays(fromDateStr: string, toDateStr: string): number {
  const [fy, fm, fd] = fromDateStr.split("-").map(Number);
  const [ty, tm, td] = toDateStr.split("-").map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / (1000 * 60 * 60 * 24));
}

export interface EvaluatedSubscription {
  id: string;
  barbershopId: string;
  planName: string;
  amountCents: number;
  graceDays: number;
  trialEndsAt: string | null;
  nextDueDate: string;
  lastPaidAt: Date | null;
  status: SubscriptionStatus;
  isTrial: boolean;
  trialDaysRemaining: number;
  daysOverdue: number;
  daysUntilDue: number;
  graceDaysRemaining: number;
  blockDate: string;
  isBlocked: boolean;
}

export function evaluateSubscriptionStatus(
  sub: {
    id: string;
    barbershopId: string;
    planName: string;
    amountCents: number;
    graceDays: number;
    trialEndsAt: string | null;
    nextDueDate: string;
    lastPaidAt: Date | null;
  },
  todayOverride?: string
): EvaluatedSubscription {
  const today = todayOverride || getTodayDateBR();
  const daysOverdue = diffCalendarDays(sub.nextDueDate, today);

  // If never paid and has a trialEndsAt:
  // During the 14-day trial -> TRIAL (unlocked).
  // After trial ends without payment -> BLOCKED immediately (no extra grace period on trial).
  const isNeverPaidTrial = !sub.lastPaidAt && Boolean(sub.trialEndsAt);

  if (isNeverPaidTrial && sub.trialEndsAt) {
    const trialDaysRemaining = diffCalendarDays(today, sub.trialEndsAt);
    if (trialDaysRemaining >= 0) {
      return {
        ...sub,
        status: "TRIAL",
        isTrial: true,
        trialDaysRemaining,
        daysOverdue: 0,
        daysUntilDue: trialDaysRemaining,
        graceDaysRemaining: 0,
        blockDate: addDaysToDateStr(sub.trialEndsAt, 1),
        isBlocked: false,
      };
    }
    return {
      ...sub,
      status: "BLOCKED",
      isTrial: false,
      trialDaysRemaining: 0,
      daysOverdue: Math.abs(trialDaysRemaining),
      daysUntilDue: 0,
      graceDaysRemaining: 0,
      blockDate: addDaysToDateStr(sub.trialEndsAt, 1),
      isBlocked: true,
    };
  }

  const blockDate = addDaysToDateStr(sub.nextDueDate, sub.graceDays + 1);

  if (daysOverdue <= 0) {
    return {
      ...sub,
      status: "ACTIVE",
      isTrial: false,
      trialDaysRemaining: 0,
      daysOverdue: 0,
      daysUntilDue: Math.abs(daysOverdue),
      graceDaysRemaining: sub.graceDays,
      blockDate,
      isBlocked: false,
    };
  }

  if (daysOverdue <= sub.graceDays) {
    return {
      ...sub,
      status: "GRACE_PERIOD",
      isTrial: false,
      trialDaysRemaining: 0,
      daysOverdue,
      daysUntilDue: 0,
      graceDaysRemaining: sub.graceDays - daysOverdue,
      blockDate,
      isBlocked: false,
    };
  }

  return {
    ...sub,
    status: "BLOCKED",
    isTrial: false,
    trialDaysRemaining: 0,
    daysOverdue,
    daysUntilDue: 0,
    graceDaysRemaining: 0,
    blockDate,
    isBlocked: true,
  };
}

export async function getOrCreateSubscription(barbershopId: string) {
  let sub = await prisma.subscription.findUnique({ where: { barbershopId } });
  if (!sub) {
    const trialEnd = addDaysToDateStr(getTodayDateBR(), 14);
    sub = await prisma.subscription.create({
      data: {
        barbershopId,
        planName: "Plano Mensal Completo",
        amountCents: 4999,
        graceDays: 5,
        trialEndsAt: trialEnd,
        nextDueDate: trialEnd,
        lastPaidAt: null,
      },
    });
  }
  return sub;
}

export async function getEvaluatedSubscription(
  barbershopId: string
): Promise<EvaluatedSubscription> {
  const sub = await getOrCreateSubscription(barbershopId);
  return evaluateSubscriptionStatus(sub);
}

export async function requireActiveSubscription(
  barbershopId: string
): Promise<NextResponse | null> {
  const barbershop = await prisma.barbershop.findUnique({
    where: { id: barbershopId },
    select: { active: true },
  });
  if (!barbershop || !barbershop.active) {
    return NextResponse.json(
      {
        error: "Esta barbearia está temporariamente desativada pela plataforma.",
        code: "BARBERSHOP_INACTIVE",
      },
      { status: 403 }
    );
  }

  const evaluated = await getEvaluatedSubscription(barbershopId);
  if (evaluated.isBlocked) {
    return NextResponse.json(
      {
        error:
          "Período de teste encerrado ou assinatura bloqueada por falta de pagamento. Regularize na aba Assinatura para liberar o painel.",
        code: "SUBSCRIPTION_BLOCKED",
      },
      { status: 402 }
    );
  }
  return null;
}

export async function approveSubscriptionPayment(paymentId: string) {
  const payment = await prisma.subscriptionPayment.findUnique({
    where: { id: paymentId },
    include: { subscription: true },
  });
  if (!payment) return null;
  if (payment.status === "APPROVED") {
    return {
      payment,
      subscription: evaluateSubscriptionStatus(payment.subscription),
    };
  }

  const sub = payment.subscription;
  const today = getTodayDateBR();
  const baseDate = sub.nextDueDate > today ? sub.nextDueDate : today;
  const newNextDueDate = addDaysToDateStr(baseDate, 30);

  const [updatedPayment, updatedSub] = await prisma.$transaction([
    prisma.subscriptionPayment.update({
      where: { id: paymentId },
      data: {
        status: "APPROVED",
        paidAt: new Date(),
      },
    }),
    prisma.subscription.update({
      where: { id: sub.id },
      data: {
        nextDueDate: newNextDueDate,
        lastPaidAt: new Date(),
      },
    }),
  ]);

  return {
    payment: updatedPayment,
    subscription: evaluateSubscriptionStatus(updatedSub),
  };
}

export async function getSupportInfo() {
  const now = new Date();
  const weekdayStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
  }).format(now);
  const dowMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const dow = dowMap[weekdayStr] ?? now.getDay();
  const mins = getCurrentMinutesBR();

  let isOnline = false;
  if (dow >= 1 && dow <= 5) {
    isOnline = mins >= 8 * 60 && mins < 17 * 60;
  } else if (dow === 6) {
    isOnline = mins >= 8 * 60 && mins < 12 * 60;
  }

  const rows = await prisma.platformSetting
    .findMany({
      where: { key: { in: ["support_whatsapp", "support_email"] } },
    })
    .catch(() => []);
  const map = new Map(rows.map((r) => [r.key, r.value]));

  const rawWa = (
    map.has("support_whatsapp")
      ? map.get("support_whatsapp") || ""
      : process.env.SUPPORT_WHATSAPP || ""
  ).replace(/\D/g, "");
  // Nunca exibe número fictício placeholder em produção
  const whatsapp = rawWa === "5511999990000" ? "" : rawWa;

  const email = (
    map.has("support_email")
      ? map.get("support_email") || ""
      : process.env.SUPPORT_EMAIL || "suporte@corteagendado.com.br"
  ).trim();

  return {
    whatsapp,
    email,
    isOnline,
    hours: [
      { days: "Segunda a Sexta", time: "08:00 às 17:00" },
      { days: "Sábado", time: "08:00 às 12:00" },
      { days: "Domingo", time: "Fechado" },
    ],
  };
}
