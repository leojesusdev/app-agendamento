import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { getCurrentMinutesBR, getTodayDateBR } from "./schedule";

export type SubscriptionStatus = "ACTIVE" | "GRACE_PERIOD" | "BLOCKED";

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
  planName: string;
  amountCents: number;
  graceDays: number;
  nextDueDate: string;
  lastPaidAt: Date | null;
  status: SubscriptionStatus;
  daysOverdue: number;
  daysUntilDue: number;
  graceDaysRemaining: number;
  blockDate: string;
  isBlocked: boolean;
}

export function evaluateSubscriptionStatus(
  sub: {
    id: string;
    planName: string;
    amountCents: number;
    graceDays: number;
    nextDueDate: string;
    lastPaidAt: Date | null;
  },
  todayOverride?: string
): EvaluatedSubscription {
  const today = todayOverride || getTodayDateBR();
  const daysOverdue = diffCalendarDays(sub.nextDueDate, today);
  const blockDate = addDaysToDateStr(sub.nextDueDate, sub.graceDays + 1);

  if (daysOverdue <= 0) {
    return {
      ...sub,
      status: "ACTIVE",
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
    daysOverdue,
    daysUntilDue: 0,
    graceDaysRemaining: 0,
    blockDate,
    isBlocked: true,
  };
}

export async function getOrCreateSubscription() {
  let sub = await prisma.subscription.findUnique({ where: { id: "default" } });
  if (!sub) {
    const dueStr = addDaysToDateStr(getTodayDateBR(), 30);
    sub = await prisma.subscription.create({
      data: {
        id: "default",
        planName: "Plano Mensal Completo",
        amountCents: 4999,
        graceDays: 5,
        nextDueDate: dueStr,
        lastPaidAt: new Date(),
      },
    });
  }
  return sub;
}

export async function getEvaluatedSubscription(): Promise<EvaluatedSubscription> {
  const sub = await getOrCreateSubscription();
  return evaluateSubscriptionStatus(sub);
}

export async function requireActiveSubscription(): Promise<NextResponse | null> {
  const evaluated = await getEvaluatedSubscription();
  if (evaluated.isBlocked) {
    return NextResponse.json(
      {
        error:
          "Assinatura bloqueada por falta de pagamento após o prazo de 5 dias de tolerância. Regularize na aba Assinatura para liberar o painel.",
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
  });
  if (!payment) return null;
  if (payment.status === "APPROVED") {
    return { payment, subscription: await getEvaluatedSubscription() };
  }

  const sub = await getOrCreateSubscription();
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
      where: { id: "default" },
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

export function getSupportInfo() {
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

  const whatsapp = (process.env.SUPPORT_WHATSAPP || "5511999990000").replace(
    /\D/g,
    ""
  );
  const email = process.env.SUPPORT_EMAIL || "suporte@navalhaebrasa.com.br";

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
