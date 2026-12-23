import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession } from "@/lib/tokens";
import { requireActiveSubscription } from "@/lib/subscription";
import {
  formatDateBR,
  getDayOfWeekFromDateStr,
  getTodayDateBR,
  WEEKDAY_NAMES_PT,
} from "@/lib/schedule";

const MONTH_LABELS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

function computeApptNet(appt: {
  totalPriceCents: number;
  totalCostCents: number;
  commissionCents: number;
  netProfitCents: number;
}) {
  if (
    appt.netProfitCents === 0 &&
    appt.totalPriceCents > 0 &&
    appt.totalCostCents === 0 &&
    appt.commissionCents === 0
  ) {
    return appt.totalPriceCents;
  }
  return appt.netProfitCents;
}

export async function GET(req: NextRequest) {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription(session.barbershopId);
  if (blocked) return blocked;

  try {
    const today = getTodayDateBR();
    const currentYear = today.slice(0, 4);
    const currentMonth = today.slice(0, 7); // YYYY-MM

    const year = req.nextUrl.searchParams.get("year") || currentYear;
    const month = req.nextUrl.searchParams.get("month") || "all"; // "all" | "01".."12"
    const date = req.nextUrl.searchParams.get("date") || ""; // optional YYYY-MM-DD

    const allAppointments = await prisma.appointment.findMany({
      where: { barbershopId: session.barbershopId },
      include: {
        barber: {
          select: {
            id: true,
            name: true,
            photoUrl: true,
            commissionPct: true,
          },
        },
        services: true,
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    });

    // Regra de negócio: valores só são computados após o status CONCLUÍDO (COMPLETED)
    const isCompleted = (status: string) => status === "COMPLETED";

    // Filter for the selected period (date overrides month/year)
    const inPeriod = (apptDate: string) => {
      if (date) return apptDate === date;
      if (year !== "all" && !apptDate.startsWith(`${year}-`)) return false;
      if (month !== "all" && apptDate.slice(5, 7) !== month) return false;
      return true;
    };

    const periodAll = allAppointments.filter((a) => inPeriod(a.date));
    const periodValid = periodAll.filter((a) => isCompleted(a.status));
    const pendingConfirmedCount = periodAll.filter(
      (a) => a.status === "CONFIRMED"
    ).length;
    const canceledCount = periodAll.filter((a) => a.status === "CANCELED").length;

    // Quick fixed cards: Today & This Month (apenas concluídos)
    const todayValid = allAppointments.filter(
      (a) => a.date === today && isCompleted(a.status)
    );
    const thisMonthValid = allAppointments.filter(
      (a) => a.date.startsWith(currentMonth) && isCompleted(a.status)
    );

    const summarize = (list: typeof allAppointments) => {
      const grossRevenueCents = list.reduce((s, a) => s + a.totalPriceCents, 0);
      const totalCostCents = list.reduce((s, a) => s + a.totalCostCents, 0);
      const totalCommissionCents = list.reduce(
        (s, a) => s + a.commissionCents,
        0
      );
      const netProfitCents = list.reduce((s, a) => s + computeApptNet(a), 0);
      const count = list.length;
      const avgTicketCents = count > 0 ? Math.round(grossRevenueCents / count) : 0;
      return {
        grossRevenueCents,
        totalCostCents,
        totalCommissionCents,
        netProfitCents,
        count,
        avgTicketCents,
      };
    };

    const periodSummary = summarize(periodValid);
    const todaySummary = summarize(todayValid);
    const thisMonthSummary = summarize(thisMonthValid);

    // Monthly series for the selected year (12 months)
    const seriesYear = year === "all" ? currentYear : year;
    const monthlySeries = MONTH_LABELS.map((label, idx) => {
      const mm = String(idx + 1).padStart(2, "0");
      const prefix = `${seriesYear}-${mm}`;
      const items = allAppointments.filter(
        (a) => a.date.startsWith(prefix) && isCompleted(a.status)
      );
      const s = summarize(items);
      return {
        month: mm,
        label,
        grossRevenueCents: s.grossRevenueCents,
        netProfitCents: s.netProfitCents,
        count: s.count,
      };
    });

    // Daily series within selected period
    const dailyMap = new Map<
      string,
      { date: string; label: string; grossRevenueCents: number; netProfitCents: number; count: number }
    >();
    for (const a of periodValid) {
      const cur = dailyMap.get(a.date) || {
        date: a.date,
        label: formatDateBR(a.date).slice(0, 5),
        grossRevenueCents: 0,
        netProfitCents: 0,
        count: 0,
      };
      cur.grossRevenueCents += a.totalPriceCents;
      cur.netProfitCents += computeApptNet(a);
      cur.count += 1;
      dailyMap.set(a.date, cur);
    }
    const dailySeries = Array.from(dailyMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    // Weekday series (0..6)
    const weekdayBuckets = WEEKDAY_NAMES_PT.map((label, dow) => ({
      dow,
      label,
      shortLabel: label.slice(0, 3),
      count: 0,
      grossRevenueCents: 0,
      netProfitCents: 0,
    }));
    for (const a of periodValid) {
      const dow = getDayOfWeekFromDateStr(a.date);
      weekdayBuckets[dow].count += 1;
      weekdayBuckets[dow].grossRevenueCents += a.totalPriceCents;
      weekdayBuckets[dow].netProfitCents += computeApptNet(a);
    }
    const weekdaySeries = weekdayBuckets.filter(
      (d) => d.count > 0 || (d.dow >= 2 && d.dow <= 6)
    );

    // Hour series
    const hourMap = new Map<
      string,
      { hour: string; count: number; grossRevenueCents: number }
    >();
    for (const a of periodValid) {
      const cur = hourMap.get(a.startTime) || {
        hour: a.startTime,
        count: 0,
        grossRevenueCents: 0,
      };
      cur.count += 1;
      cur.grossRevenueCents += a.totalPriceCents;
      hourMap.set(a.startTime, cur);
    }
    const hourSeries = Array.from(hourMap.values()).sort((a, b) =>
      a.hour.localeCompare(b.hour)
    );

    // Service ranking
    const serviceMap = new Map<
      string,
      {
        serviceName: string;
        count: number;
        grossRevenueCents: number;
        costCents: number;
        commissionCents: number;
        netProfitCents: number;
      }
    >();
    let totalServiceBookings = 0;
    for (const a of periodValid) {
      for (const s of a.services) {
        totalServiceBookings += 1;
        const comm = Math.round((s.priceCents * (a.commissionPct || 0)) / 100);
        const net = s.priceCents - s.costCents - comm;
        const cur = serviceMap.get(s.serviceName) || {
          serviceName: s.serviceName,
          count: 0,
          grossRevenueCents: 0,
          costCents: 0,
          commissionCents: 0,
          netProfitCents: 0,
        };
        cur.count += 1;
        cur.grossRevenueCents += s.priceCents;
        cur.costCents += s.costCents;
        cur.commissionCents += comm;
        cur.netProfitCents += net;
        serviceMap.set(s.serviceName, cur);
      }
    }
    const serviceRanking = Array.from(serviceMap.values())
      .map((s) => ({
        ...s,
        sharePct:
          totalServiceBookings > 0
            ? Math.round((s.count / totalServiceBookings) * 100)
            : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Barber ranking
    const barberMap = new Map<
      string,
      {
        barberId: string;
        name: string;
        photoUrl: string | null;
        commissionPct: number;
        count: number;
        grossRevenueCents: number;
        commissionCents: number;
        netProfitCents: number;
      }
    >();
    for (const a of periodValid) {
      const cur = barberMap.get(a.barberId) || {
        barberId: a.barberId,
        name: a.barber.name,
        photoUrl: a.barber.photoUrl,
        commissionPct: a.barber.commissionPct,
        count: 0,
        grossRevenueCents: 0,
        commissionCents: 0,
        netProfitCents: 0,
      };
      cur.count += 1;
      cur.grossRevenueCents += a.totalPriceCents;
      cur.commissionCents += a.commissionCents;
      cur.netProfitCents += computeApptNet(a);
      barberMap.set(a.barberId, cur);
    }
    const barberRanking = Array.from(barberMap.values())
      .map((b) => ({
        ...b,
        avgTicketCents: b.count > 0 ? Math.round(b.grossRevenueCents / b.count) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Highlights
    const mostBookedService = serviceRanking[0] || null;
    const mostProfitableService =
      [...serviceRanking].sort(
        (a, b) => b.netProfitCents - a.netProfitCents
      )[0] || null;
    const mostRequestedBarber = barberRanking[0] || null;
    const peakDate =
      [...dailySeries].sort((a, b) => b.count - a.count)[0] || null;
    const peakWeekday =
      [...weekdayBuckets]
        .filter((d) => d.count > 0)
        .sort((a, b) => b.count - a.count)[0] || null;
    const peakHour =
      [...hourSeries].sort((a, b) => b.count - a.count)[0] || null;

    // Available years for selector
    const yearsSet = new Set<string>([currentYear]);
    for (const a of allAppointments) {
      yearsSet.add(a.date.slice(0, 4));
    }
    const availableYears = Array.from(yearsSet).sort().reverse();

    return NextResponse.json({
      filters: { year, month, date, seriesYear },
      availableYears,
      today: { date: today, ...todaySummary },
      thisMonth: { month: currentMonth, ...thisMonthSummary },
      period: { ...periodSummary, pendingConfirmedCount, canceledCount },
      highlights: {
        mostBookedService,
        mostProfitableService,
        mostRequestedBarber,
        peakDate: peakDate
          ? { ...peakDate, dateBR: formatDateBR(peakDate.date) }
          : null,
        peakWeekday,
        peakHour,
      },
      monthlySeries,
      dailySeries,
      weekdaySeries,
      hourSeries,
      serviceRanking,
      barberRanking,
    });
  } catch (error) {
    console.error("Dashboard API error:", error);
    return NextResponse.json(
      { error: "Erro ao gerar dados da dashboard." },
      { status: 500 }
    );
  }
}
