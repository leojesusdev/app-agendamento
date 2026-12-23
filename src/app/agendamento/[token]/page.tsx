"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  Flame,
  Calendar,
  Clock,
  MapPin,
  Scissors,
  User,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  MessageCircle,
  ArrowLeft,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

interface Barber {
  id: string;
  name: string;
  specialty: string;
}

interface AppointmentData {
  id: string;
  manageToken: string;
  customerName: string;
  customerPhone: string;
  barberId: string;
  date: string;
  startTime: string;
  endTime: string;
  totalPriceCents: number;
  totalDurationMin: number;
  status: "CONFIRMED" | "COMPLETED" | "CANCELED";
  barber: Barber;
  services: Array<{ id: string; serviceName: string; priceCents: number }>;
}

interface ConfigData {
  slug?: string;
  name: string;
  slogan: string;
  address: string;
  logoUrl: string | null;
  whatsappNumber: string;
  cancelNoticeHours: number;
  openingHours: Record<string, { closed: boolean; open: string; close: string }>;
}

const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatDateBR(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return `${WEEKDAY_SHORT[dt.getDay()]}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
}

export default function ManageAppointmentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [loading, setLoading] = useState(true);
  const [appointment, setAppointment] = useState<AppointmentData | null>(null);
  const [config, setConfig] = useState<ConfigData | null>(null);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [canModify, setCanModify] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [confirmCancel, setConfirmCancel] = useState(false);
  const [processing, setProcessing] = useState(false);

  const [showReschedule, setShowReschedule] = useState(false);
  const [newBarberId, setNewBarberId] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newSlots, setNewSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [newTime, setNewTime] = useState("");

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/appointments/${encodeURIComponent(token)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Agendamento não encontrado.");
        return;
      }
      setAppointment(data.appointment);
      setConfig(data.config);
      setBarbers(data.barbers || []);
      setCanModify(Boolean(data.canModify));
      setNewBarberId(data.appointment.barberId);
      setNewDate(data.appointment.date);
    } catch {
      setError("Erro ao carregar agendamento.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!showReschedule || !newBarberId || !newDate || !appointment) return;
    let active = true;
    async function loadSlots() {
      setSlotsLoading(true);
      setNewTime("");
      try {
        const res = await fetch(
          `/api/availability?barberId=${encodeURIComponent(newBarberId)}&date=${encodeURIComponent(newDate)}&durationMin=${appointment?.totalDurationMin}&excludeAppointmentId=${encodeURIComponent(appointment?.id || "")}`
        );
        const data = await res.json();
        if (active) setNewSlots(data.slots || []);
      } catch {
        if (active) setNewSlots([]);
      } finally {
        if (active) setSlotsLoading(false);
      }
    }
    loadSlots();
    return () => {
      active = false;
    };
  }, [showReschedule, newBarberId, newDate, appointment]);

  async function handleCancel() {
    setProcessing(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/appointments/${encodeURIComponent(token)}/cancel`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível cancelar.");
        return;
      }
      setAppointment(data.appointment);
      setCanModify(false);
      setConfirmCancel(false);
      setFeedback("Agendamento cancelado com sucesso! Enviamos a confirmação no seu WhatsApp.");
    } catch {
      setError("Erro ao cancelar agendamento.");
    } finally {
      setProcessing(false);
    }
  }

  async function handleReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!newTime) return;
    setProcessing(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/appointments/${encodeURIComponent(token)}/reschedule`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            barberId: newBarberId,
            date: newDate,
            startTime: newTime,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível reagendar.");
        return;
      }
      setAppointment(data.appointment);
      setShowReschedule(false);
      setFeedback("Agendamento reagendado com sucesso! Enviamos o novo comprovante no WhatsApp.");
    } catch {
      setError("Erro ao reagendar.");
    } finally {
      setProcessing(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#121212] flex items-center justify-center text-zinc-400">
        <div className="w-8 h-8 rounded-full border-2 border-[#D97706] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="min-h-screen bg-[#121212] text-[#F4F4F5] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#27272A] border border-zinc-800 rounded-2xl p-6 text-center space-y-4">
          <XCircle className="w-12 h-12 text-red-400 mx-auto" />
          <h1 className="font-serif text-xl font-bold">Agendamento não encontrado</h1>
          <p className="text-sm text-zinc-400">
            {error || "Verifique se o link utilizado está correto."}
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97706] text-white text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar para Agendamento
          </Link>
        </div>
      </div>
    );
  }

  const statusBadge = {
    CONFIRMED: {
      label: "Confirmado",
      cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
      icon: CheckCircle2,
    },
    COMPLETED: {
      label: "Concluído",
      cls: "bg-sky-500/15 text-sky-300 border-sky-500/40",
      icon: CheckCircle2,
    },
    CANCELED: {
      label: "Cancelado",
      cls: "bg-red-500/15 text-red-300 border-red-500/40",
      icon: XCircle,
    },
  }[appointment.status];

  const StatusIcon = statusBadge.icon;

  return (
    <div className="min-h-screen bg-[#121212] text-[#F4F4F5] px-4 py-8">
      <div className="max-w-lg mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm text-zinc-400 hover:text-[#F4F4F5] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Início
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {config?.logoUrl ? (
              <img
                src={config.logoUrl}
                alt={config.name}
                className="w-7 h-7 rounded-lg object-cover border border-[#D97706]/50"
              />
            ) : (
              <Flame className="w-5 h-5 text-[#D97706]" />
            )}
            <span className="font-serif font-bold text-sm">
              {config?.name || "Corte Agendado"}
            </span>
          </div>
        </div>

        <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-6 shadow-xl space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-serif text-2xl font-bold">Seu Agendamento</h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Olá, {appointment.customerName}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${statusBadge.cls}`}
            >
              <StatusIcon className="w-3.5 h-3.5" />
              {statusBadge.label}
            </span>
          </div>

          {feedback && (
            <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 text-sm">
              {feedback}
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-sm">
              {error}
            </div>
          )}

          <div className="bg-[#121212] border border-zinc-800 rounded-xl p-4 space-y-3 text-sm">
            <div className="flex items-center gap-3">
              <User className="w-4 h-4 text-[#D97706] shrink-0" />
              <div>
                <p className="text-xs text-zinc-400">Profissional</p>
                <p className="font-semibold">{appointment.barber.name}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Calendar className="w-4 h-4 text-[#D97706] shrink-0" />
              <div>
                <p className="text-xs text-zinc-400">Data</p>
                <p className="font-semibold">{formatDateBR(appointment.date)}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Clock className="w-4 h-4 text-[#D97706] shrink-0" />
              <div>
                <p className="text-xs text-zinc-400">Horário</p>
                <p className="font-semibold text-[#D97706]">
                  {appointment.startTime} às {appointment.endTime} ({appointment.totalDurationMin} min)
                </p>
              </div>
            </div>
            <div className="border-t border-zinc-800 pt-3">
              <p className="text-xs text-zinc-400 flex items-center gap-1.5 mb-2">
                <Scissors className="w-3.5 h-3.5 text-[#D97706]" />
                Serviços
              </p>
              <ul className="space-y-1">
                {appointment.services.map((s) => (
                  <li key={s.id} className="flex justify-between">
                    <span>• {s.serviceName}</span>
                    <span className="text-zinc-300">{formatPrice(s.priceCents)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex justify-between font-bold text-base mt-3 pt-2 border-t border-zinc-800">
                <span>Total</span>
                <span className="text-[#D97706]">
                  {formatPrice(appointment.totalPriceCents)}
                </span>
              </div>
            </div>
            {config && (
              <div className="border-t border-zinc-800 pt-3 flex items-start gap-2 text-xs text-zinc-300">
                <MapPin className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                <span>{config.address}</span>
              </div>
            )}
          </div>

          {appointment.status === "CONFIRMED" && (
            <div className="p-3.5 rounded-xl bg-[#D97706]/15 border border-[#D97706]/40 flex items-start gap-2.5 text-xs text-amber-100">
              <Clock className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
              <span>
                <strong>Lembrete:</strong> Chegue com{" "}
                <strong>10 minutos de antecedência</strong> ao horário marcado.
              </span>
            </div>
          )}

          {appointment.status === "CONFIRMED" && canModify && (
            <div className="space-y-3">
              {!showReschedule && !confirmCancel && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowReschedule(true);
                      setConfirmCancel(false);
                    }}
                    className="py-3 px-4 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Reagendar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmCancel(true);
                      setShowReschedule(false);
                    }}
                    className="py-3 px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-300 font-semibold text-sm flex items-center justify-center gap-2 transition"
                  >
                    <XCircle className="w-4 h-4" />
                    Cancelar Horário
                  </button>
                </div>
              )}

              {confirmCancel && (
                <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/40 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-semibold text-red-200">
                        Confirmar cancelamento?
                      </p>
                      <p className="text-xs text-red-300/80 mt-0.5">
                        Seu horário será liberado imediatamente e você receberá a confirmação no WhatsApp.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={processing}
                      onClick={handleCancel}
                      className="flex-1 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition"
                    >
                      {processing ? "Cancelando..." : "Sim, cancelar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancel(false)}
                      className="flex-1 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-medium transition"
                    >
                      Voltar
                    </button>
                  </div>
                </div>
              )}

              {showReschedule && (
                <form
                  onSubmit={handleReschedule}
                  className="p-4 rounded-xl bg-[#18181B] border border-zinc-700 space-y-4"
                >
                  <h2 className="font-semibold text-sm text-[#D97706]">
                    Escolha o novo horário
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">
                        Profissional
                      </label>
                      <select
                        value={newBarberId}
                        onChange={(e) => setNewBarberId(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#27272A] border border-zinc-700 text-sm text-[#F4F4F5]"
                      >
                        {barbers.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">
                        Nova Data
                      </label>
                      <input
                        type="date"
                        value={newDate}
                        onChange={(e) => setNewDate(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#27272A] border border-zinc-700 text-sm text-[#F4F4F5]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      Horários livres ({appointment.totalDurationMin} min)
                    </label>
                    {slotsLoading ? (
                      <p className="text-xs text-zinc-400 py-3">Buscando horários...</p>
                    ) : newSlots.length === 0 ? (
                      <p className="text-xs text-zinc-400 py-3">
                        Nenhum horário disponível nesta data.
                      </p>
                    ) : (
                      <div className="grid grid-cols-4 gap-2">
                        {newSlots.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setNewTime(slot)}
                            className={`py-2 rounded-lg text-xs font-semibold border transition ${
                              newTime === slot
                                ? "bg-[#D97706] border-[#D97706] text-white"
                                : "bg-[#27272A] border-zinc-700 text-zinc-200 hover:border-[#D97706]"
                            }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={!newTime || processing}
                      className="flex-1 py-2.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] disabled:opacity-40 text-white text-sm font-semibold transition"
                    >
                      {processing ? "Salvando..." : "Confirmar Novo Horário"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowReschedule(false)}
                      className="px-4 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm transition"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {appointment.status === "CONFIRMED" && !canModify && (
            <div className="p-4 rounded-xl bg-amber-950/30 border border-[#D97706]/40 text-xs text-amber-200 space-y-2">
              <p className="font-semibold">
                Prazo de cancelamento online encerrado
              </p>
              <p className="text-amber-200/80">
                Cancelamentos e reagendamentos pelo link são aceitos com até{" "}
                {config?.cancelNoticeHours ?? 2} horas de antecedência. Caso precise de ajuda,
                fale diretamente com a barbearia pelo WhatsApp.
              </p>
            </div>
          )}

          <div className="pt-2 border-t border-zinc-800 flex flex-col sm:flex-row gap-2">
            {config?.whatsappNumber && (
              <a
                href={`https://wa.me/${config.whatsappNumber.replace(/\D/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center justify-center gap-1.5 transition"
              >
                <MessageCircle className="w-4 h-4" />
                Falar com a barbearia no WhatsApp
              </a>
            )}
            <Link
              href={config?.slug ? `/b/${config.slug}` : "/"}
              className="flex-1 py-2.5 px-3 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-medium flex items-center justify-center gap-1.5 transition"
            >
              Novo Agendamento
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
