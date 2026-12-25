"use client";

import { useEffect, useState } from "react";
import {
  TrendingUp,
  DollarSign,
  Award,
  Scissors,
  Users,
  Calendar,
  Clock,
  Flame,
  RefreshCw,
  BarChart3,
  PieChart,
} from "lucide-react";

interface FinancialSummary {
  grossRevenueCents: number;
  totalCostCents: number;
  totalCommissionCents: number;
  netProfitCents: number;
  count: number;
  avgTicketCents: number;
}

interface ServiceRankItem {
  serviceName: string;
  count: number;
  grossRevenueCents: number;
  costCents: number;
  commissionCents: number;
  netProfitCents: number;
  sharePct: number;
}

interface BarberRankItem {
  barberId: string;
  name: string;
  photoUrl: string | null;
  commissionPct: number;
  count: number;
  grossRevenueCents: number;
  commissionCents: number;
  netProfitCents: number;
  avgTicketCents: number;
}

interface DashboardResponse {
  filters: {
    year: string;
    month: string;
    date: string;
    seriesYear: string;
  };
  availableYears: string[];
  today: FinancialSummary & { date: string; forecast?: FinancialSummary };
  thisMonth: FinancialSummary & { month: string; forecast?: FinancialSummary };
  period: FinancialSummary & {
    pendingConfirmedCount: number;
    canceledCount: number;
    dueCount?: number;
    completionRatePct?: number | null;
    forecast?: FinancialSummary;
  };
  highlights: {
    mostBookedService: ServiceRankItem | null;
    mostProfitableService: ServiceRankItem | null;
    mostRequestedBarber: BarberRankItem | null;
    peakDate: {
      date: string;
      dateBR: string;
      count: number;
      grossRevenueCents: number;
      netProfitCents: number;
    } | null;
    peakWeekday: {
      label: string;
      count: number;
      grossRevenueCents: number;
      netProfitCents: number;
    } | null;
    peakHour: {
      hour: string;
      count: number;
      grossRevenueCents: number;
    } | null;
  };
  monthlySeries: Array<{
    month: string;
    label: string;
    grossRevenueCents: number;
    netProfitCents: number;
    count: number;
  }>;
  dailySeries: Array<{
    date: string;
    label: string;
    grossRevenueCents: number;
    netProfitCents: number;
    count: number;
  }>;
  weekdaySeries: Array<{
    dow: number;
    label: string;
    shortLabel: string;
    count: number;
    grossRevenueCents: number;
    netProfitCents: number;
  }>;
  hourSeries: Array<{
    hour: string;
    count: number;
    grossRevenueCents: number;
  }>;
  serviceRanking: ServiceRankItem[];
  barberRanking: BarberRankItem[];
}

const MONTHS = [
  { value: "all", label: "Todos os meses" },
  { value: "01", label: "Janeiro" },
  { value: "02", label: "Fevereiro" },
  { value: "03", label: "Março" },
  { value: "04", label: "Abril" },
  { value: "05", label: "Maio" },
  { value: "06", label: "Junho" },
  { value: "07", label: "Julho" },
  { value: "08", label: "Agosto" },
  { value: "09", label: "Setembro" },
  { value: "10", label: "Outubro" },
  { value: "11", label: "Novembro" },
  { value: "12", label: "Dezembro" },
];

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function getInitials(name: string) {
  return name
    .replace(/"[^"]*"/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export default function BusinessDashboard() {
  const currentYear = String(new Date().getFullYear());
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState("all");
  const [date, setDate] = useState("");
  const [serviceSort, setServiceSort] = useState<"count" | "profit">("count");

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadDashboard() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ year, month });
      if (date) params.set("date", date);
      const res = await fetch(`/api/admin/dashboard?${params.toString()}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month, date]);

  if (loading && !data) {
    return (
      <div className="py-20 flex justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#D97706] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-8 text-center text-zinc-400">
        Não foi possível carregar os dados da dashboard.
      </div>
    );
  }

  const maxMonthlyGross = Math.max(
    1,
    ...data.monthlySeries.map((m) => m.grossRevenueCents)
  );
  const maxDailyGross = Math.max(
    1,
    ...data.dailySeries.map((d) => d.grossRevenueCents)
  );
  const maxWeekdayCount = Math.max(
    1,
    ...data.weekdaySeries.map((w) => w.count)
  );
  const maxHourCount = Math.max(1, ...data.hourSeries.map((h) => h.count));

  const sortedServices = [...data.serviceRanking].sort((a, b) =>
    serviceSort === "profit"
      ? b.netProfitCents - a.netProfitCents
      : b.count - a.count
  );

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[11px] text-zinc-400 mb-1">Ano</label>
          <select
            value={year}
            onChange={(e) => {
              setDate("");
              setYear(e.target.value);
            }}
            className="px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs text-[#F4F4F5]"
          >
            <option value="all">Todos os anos</option>
            {data.availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-zinc-400 mb-1">Mês</label>
          <select
            value={month}
            onChange={(e) => {
              setDate("");
              setMonth(e.target.value);
            }}
            className="px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs text-[#F4F4F5]"
          >
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-zinc-400 mb-1">
            Data Específica
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs text-[#F4F4F5]"
            />
            {date && (
              <button
                type="button"
                onClick={() => setDate("")}
                className="px-2.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-300"
              >
                Limpar
              </button>
            )}
          </div>
        </div>

        <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-300">
          <strong>Como ler:</strong> receita realizada e rankings contam só
          atendimentos concluídos no período; receita prevista conta os
          confirmados que ainda vão acontecer.
          {data.period.pendingConfirmedCount > 0 && (
            <span className="text-zinc-300">
              {" "}
              • <strong>{data.period.pendingConfirmedCount}</strong> previsto(s) aguardando atendimento
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={loadDashboard}
          className="ml-auto px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 flex items-center gap-1.5 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Atualizar
        </button>
      </div>

      {/* Top Financial KPIs — Realizado vs Previsto */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Receita Realizada</span>
            <DollarSign className="w-4 h-4 text-[#D97706]" />
          </div>
          <p className="text-2xl font-bold text-[#D97706] tabular-nums">
            {formatPrice(data.period.grossRevenueCents)}
          </p>
          <p className="text-[11px] text-zinc-400">
            {data.period.count} concluído(s) • Ticket{" "}
            <strong className="text-zinc-200">
              {formatPrice(data.period.avgTicketCents)}
            </strong>
          </p>
        </div>

        <div className="bg-[#27272A] border border-emerald-500/30 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Lucro Realizado</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-emerald-400 tabular-nums">
            {formatPrice(data.period.netProfitCents)}
          </p>
          <p className="text-[11px] text-zinc-400">
            Comissões: {formatPrice(data.period.totalCommissionCents)} • Custos:{" "}
            {formatPrice(data.period.totalCostCents)}
          </p>
        </div>

        <div className="bg-[#27272A] border border-sky-500/30 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Receita Prevista</span>
            <Clock className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-bold text-sky-300 tabular-nums">
            {formatPrice(data.period.forecast?.grossRevenueCents ?? 0)}
          </p>
          <p className="text-[11px] text-zinc-400">
            {data.period.forecast?.count ?? data.period.pendingConfirmedCount} confirmado(s) • Lucro est.{" "}
            <strong className="text-zinc-200">
              {formatPrice(data.period.forecast?.netProfitCents ?? 0)}
            </strong>
          </p>
        </div>

        <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Taxa de Conclusão</span>
            <Award className="w-4 h-4 text-[#D97706]" />
          </div>
          <p className="text-2xl font-bold text-[#F4F4F5] tabular-nums">
            {data.period.completionRatePct !== null &&
            data.period.completionRatePct !== undefined
              ? `${data.period.completionRatePct}%`
              : "—"}
          </p>
          <p className="text-[11px] text-zinc-400">
            {(data.period.dueCount ?? 0) > 0
              ? `${data.period.count} de ${data.period.dueCount} devido(s)`
              : "Sem atendimentos devidos"}
          </p>
        </div>

        <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Hoje / Mês Atual</span>
            <Flame className="w-4 h-4 text-[#D97706]" />
          </div>
          <p className="text-2xl font-bold text-[#F4F4F5] tabular-nums">
            {formatPrice(data.thisMonth.netProfitCents)}
          </p>
          <p className="text-[11px] text-zinc-400">
            Hoje: {formatPrice(data.today.grossRevenueCents)} ({data.today.count}) • Previsto hoje:{" "}
            {formatPrice(data.today.forecast?.grossRevenueCents ?? 0)}
          </p>
        </div>
      </div>

      {/* Business Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <div className="bg-[#1C1C1F] border border-zinc-800 rounded-2xl p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D97706]/15 border border-[#D97706]/30 flex items-center justify-center shrink-0">
            <Scissors className="w-5 h-5 text-[#D97706]" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Serviço Mais Agendado
            </p>
            {data.highlights.mostBookedService ? (
              <>
                <p className="font-semibold text-sm text-[#F4F4F5] truncate mt-0.5">
                  {data.highlights.mostBookedService.serviceName}
                </p>
                <p className="text-xs text-[#D97706] mt-0.5">
                  {data.highlights.mostBookedService.count} agendamentos (
                  {data.highlights.mostBookedService.sharePct}%)
                </p>
              </>
            ) : (
              <p className="text-xs text-zinc-500 mt-1">Sem dados no período</p>
            )}
          </div>
        </div>

        <div className="bg-[#1C1C1F] border border-zinc-800 rounded-2xl p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Serviço Que Mais Dá Lucro
            </p>
            {data.highlights.mostProfitableService ? (
              <>
                <p className="font-semibold text-sm text-[#F4F4F5] truncate mt-0.5">
                  {data.highlights.mostProfitableService.serviceName}
                </p>
                <p className="text-xs text-emerald-400 mt-0.5">
                  Líquido: {formatPrice(data.highlights.mostProfitableService.netProfitCents)}{" "}
                  <span className="text-zinc-400">
                    (Bruto {formatPrice(data.highlights.mostProfitableService.grossRevenueCents)})
                  </span>
                </p>
              </>
            ) : (
              <p className="text-xs text-zinc-500 mt-1">Sem dados no período</p>
            )}
          </div>
        </div>

        <div className="bg-[#1C1C1F] border border-zinc-800 rounded-2xl p-4 flex items-start gap-3">
          {data.highlights.mostRequestedBarber?.photoUrl ? (
            <img
              src={data.highlights.mostRequestedBarber.photoUrl}
              alt={data.highlights.mostRequestedBarber.name}
              className="w-10 h-10 rounded-full object-cover border border-[#D97706] shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-[#D97706]/15 border border-[#D97706]/30 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-[#D97706]" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Profissional Mais Requisitado
            </p>
            {data.highlights.mostRequestedBarber ? (
              <>
                <p className="font-semibold text-sm text-[#F4F4F5] truncate mt-0.5">
                  {data.highlights.mostRequestedBarber.name}
                </p>
                <p className="text-xs text-[#D97706] mt-0.5">
                  {data.highlights.mostRequestedBarber.count} atendimentos •{" "}
                  {formatPrice(data.highlights.mostRequestedBarber.grossRevenueCents)}
                </p>
              </>
            ) : (
              <p className="text-xs text-zinc-500 mt-1">Sem dados no período</p>
            )}
          </div>
        </div>

        <div className="bg-[#1C1C1F] border border-zinc-800 rounded-2xl p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5 text-[#D97706]" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Data Mais Agendada
            </p>
            {data.highlights.peakDate ? (
              <>
                <p className="font-semibold text-sm text-[#F4F4F5] mt-0.5">
                  {data.highlights.peakDate.dateBR}
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {data.highlights.peakDate.count} agendamentos •{" "}
                  <span className="text-emerald-400">
                    {formatPrice(data.highlights.peakDate.netProfitCents)}
                  </span>
                </p>
              </>
            ) : (
              <p className="text-xs text-zinc-500 mt-1">Sem dados no período</p>
            )}
          </div>
        </div>

        <div className="bg-[#1C1C1F] border border-zinc-800 rounded-2xl p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5 text-[#D97706]" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Dia da Semana Mais Disputado
            </p>
            {data.highlights.peakWeekday ? (
              <>
                <p className="font-semibold text-sm text-[#F4F4F5] mt-0.5">
                  {data.highlights.peakWeekday.label}
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {data.highlights.peakWeekday.count} agendamentos •{" "}
                  {formatPrice(data.highlights.peakWeekday.grossRevenueCents)}
                </p>
              </>
            ) : (
              <p className="text-xs text-zinc-500 mt-1">Sem dados no período</p>
            )}
          </div>
        </div>

        <div className="bg-[#1C1C1F] border border-zinc-800 rounded-2xl p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5 text-[#D97706]" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Horário Mais Agendado
            </p>
            {data.highlights.peakHour ? (
              <>
                <p className="font-semibold text-sm text-[#F4F4F5] mt-0.5">
                  {data.highlights.peakHour.hour}
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {data.highlights.peakHour.count}{" "}
                  {data.highlights.peakHour.count === 1
                    ? "agendamento"
                    : "agendamentos"}{" "}
                  neste horário
                </p>
              </>
            ) : (
              <p className="text-xs text-zinc-500 mt-1">Sem dados no período</p>
            )}
          </div>
        </div>
      </div>

      {/* Monthly Chart (Jan - Dec) */}
      <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-serif text-lg font-bold">
              Faturamento &amp; Lucro por Mês ({data.filters.seriesYear})
            </h3>
            <p className="text-xs text-zinc-400">
              Clique em um mês para filtrar os detalhes abaixo.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-zinc-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706]" />
              Bruto
            </span>
            <span className="flex items-center gap-1.5 text-zinc-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              Líquido
            </span>
          </div>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 items-end h-52 pt-4">
          {data.monthlySeries.map((m) => {
            const grossH = Math.round((m.grossRevenueCents / maxMonthlyGross) * 100);
            const netH = Math.round((m.netProfitCents / maxMonthlyGross) * 100);
            const isSelected = month === m.month && !date;
            return (
              <button
                key={m.month}
                type="button"
                onClick={() => {
                  setDate("");
                  setMonth(isSelected ? "all" : m.month);
                }}
                title={`${m.label}: Bruto ${formatPrice(m.grossRevenueCents)} | Líquido ${formatPrice(m.netProfitCents)} (${m.count} atend.)`}
                className={`group flex flex-col items-center h-full justify-end rounded-xl p-1 transition ${
                  isSelected
                    ? "bg-[#D97706]/15 ring-1 ring-[#D97706]"
                    : "hover:bg-zinc-800/60"
                }`}
              >
                <div className="w-full flex-1 flex items-end justify-center gap-1 pb-1.5">
                  <div
                    className="w-2.5 sm:w-3 rounded-t bg-[#D97706] transition-all"
                    style={{
                      height: m.grossRevenueCents > 0 ? `${Math.max(6, grossH)}%` : "2px",
                      opacity: m.grossRevenueCents > 0 ? 1 : 0.2,
                    }}
                  />
                  <div
                    className="w-2.5 sm:w-3 rounded-t bg-emerald-500 transition-all"
                    style={{
                      height: m.netProfitCents > 0 ? `${Math.max(6, netH)}%` : "2px",
                      opacity: m.netProfitCents > 0 ? 1 : 0.2,
                    }}
                  />
                </div>
                <span className="text-[11px] font-medium text-zinc-300">
                  {m.label}
                </span>
                <span className="text-[10px] text-zinc-500">{m.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Daily Profit Chart + Demand Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Lucro por Data */}
        <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5">
          <h3 className="font-serif text-lg font-bold mb-1">
            Lucro por Data (Evolução Diária)
          </h3>
          <p className="text-xs text-zinc-400 mb-4">
            Faturamento bruto e lucro líquido por data no período filtrado.
          </p>
          {data.dailySeries.length === 0 ? (
            <p className="text-xs text-zinc-500 py-8 text-center">
              Nenhum agendamento neste período.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {data.dailySeries.map((d) => {
                const grossPct = Math.round(
                  (d.grossRevenueCents / maxDailyGross) * 100
                );
                const netPct = Math.round(
                  (d.netProfitCents / maxDailyGross) * 100
                );
                return (
                  <div key={d.date} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-200">
                        {d.label}{" "}
                        <span className="text-zinc-500">({d.count} atend.)</span>
                      </span>
                      <span>
                        <span className="text-[#D97706] font-semibold">
                          {formatPrice(d.grossRevenueCents)}
                        </span>
                        <span className="text-zinc-500 mx-1.5">/</span>
                        <span className="text-emerald-400 font-semibold">
                          {formatPrice(d.netProfitCents)}
                        </span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-[#121212] rounded-full overflow-hidden relative">
                      <div
                        className="h-full bg-[#D97706]/50 rounded-full"
                        style={{ width: `${Math.max(4, grossPct)}%` }}
                      />
                      <div
                        className="h-full bg-emerald-500 rounded-full absolute top-0 left-0"
                        style={{ width: `${Math.max(2, netPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Dia da semana + Horários */}
        <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5 space-y-5">
          <div>
            <h3 className="font-serif text-lg font-bold mb-1">
              Movimento por Dia da Semana
            </h3>
            <p className="text-xs text-zinc-400 mb-3">
              Volume de agendamentos e faturamento por dia.
            </p>
            <div className="space-y-2">
              {data.weekdaySeries.map((w) => {
                const pct = Math.round((w.count / maxWeekdayCount) * 100);
                return (
                  <div key={w.dow} className="flex items-center gap-3 text-xs">
                    <span className="w-16 text-zinc-300 font-medium shrink-0">
                      {w.shortLabel}
                    </span>
                    <div className="flex-1 h-3 bg-[#121212] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#D97706] rounded-full transition-all"
                        style={{ width: w.count > 0 ? `${Math.max(6, pct)}%` : "0%" }}
                      />
                    </div>
                    <span className="w-28 text-right text-zinc-300 shrink-0">
                      {w.count} •{" "}
                      <span className="text-emerald-400">
                        {formatPrice(w.netProfitCents)}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-800">
            <h4 className="text-sm font-semibold text-zinc-200 mb-2.5">
              Horários Mais Agendados
            </h4>
            {data.hourSeries.length === 0 ? (
              <p className="text-xs text-zinc-500">Sem dados de horário ainda.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {data.hourSeries.map((h) => {
                  const isTop = h.count === maxHourCount;
                  return (
                    <div
                      key={h.hour}
                      className={`px-3 py-1.5 rounded-xl border text-xs flex items-center gap-1.5 ${
                        isTop
                          ? "bg-[#D97706]/20 border-[#D97706] text-[#F4F4F5] font-semibold"
                          : "bg-[#121212] border-zinc-800 text-zinc-300"
                      }`}
                    >
                      <span>{h.hour}</span>
                      <span className="px-1.5 py-0.5 rounded-md bg-zinc-800 text-[10px] text-[#D97706] font-bold">
                        {h.count}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Rankings: Services & Barbers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Service Ranking */}
        <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="font-serif text-lg font-bold flex items-center gap-2">
              <PieChart className="w-4 h-4 text-[#D97706]" />
              Ranking de Serviços
            </h3>
            <div className="flex rounded-lg bg-[#121212] p-0.5 border border-zinc-800 text-[11px]">
              <button
                type="button"
                onClick={() => setServiceSort("count")}
                className={`px-2.5 py-1 rounded-md transition ${
                  serviceSort === "count"
                    ? "bg-[#D97706] text-white font-semibold"
                    : "text-zinc-400"
                }`}
              >
                Mais Agendados
              </button>
              <button
                type="button"
                onClick={() => setServiceSort("profit")}
                className={`px-2.5 py-1 rounded-md transition ${
                  serviceSort === "profit"
                    ? "bg-emerald-600 text-white font-semibold"
                    : "text-zinc-400"
                }`}
              >
                Mais Lucrativos
              </button>
            </div>
          </div>

          {sortedServices.length === 0 ? (
            <p className="text-xs text-zinc-500 py-6 text-center">
              Nenhum serviço agendado neste período.
            </p>
          ) : (
            <div className="space-y-2.5">
              {sortedServices.map((s, idx) => (
                <div
                  key={s.serviceName}
                  className="p-3 rounded-xl bg-[#121212] border border-zinc-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      <span className="text-[#D97706] mr-1.5">#{idx + 1}</span>
                      {s.serviceName}
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      {s.count}x ({s.sharePct}%) • Bruto:{" "}
                      <span className="text-zinc-200">
                        {formatPrice(s.grossRevenueCents)}
                      </span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-emerald-400">
                      {formatPrice(s.netProfitCents)}
                    </p>
                    <p className="text-[10px] text-zinc-500">lucro líquido</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Barber Ranking */}
        <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5">
          <h3 className="font-serif text-lg font-bold flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-[#D97706]" />
            Desempenho por Profissional
          </h3>

          {data.barberRanking.length === 0 ? (
            <p className="text-xs text-zinc-500 py-6 text-center">
              Nenhum atendimento registrado neste período.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.barberRanking.map((b, idx) => (
                <div
                  key={b.barberId}
                  className="p-3 rounded-xl bg-[#121212] border border-zinc-800 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {b.photoUrl ? (
                      <img
                        src={b.photoUrl}
                        alt={b.name}
                        className="w-10 h-10 rounded-full object-cover border border-[#D97706]/70 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#27272A] border border-[#D97706]/50 flex items-center justify-center font-serif font-bold text-xs text-[#D97706] shrink-0">
                        {getInitials(b.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        <span className="text-[#D97706] mr-1">#{idx + 1}</span>
                        {b.name}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {b.count} atend. • Ticket {formatPrice(b.avgTicketCents)} •
                        Comissão {b.commissionPct}% ({formatPrice(b.commissionCents)})
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-semibold text-[#D97706]">
                      {formatPrice(b.grossRevenueCents)}
                    </p>
                    <p className="text-xs font-bold text-emerald-400">
                      {formatPrice(b.netProfitCents)} líq.
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
