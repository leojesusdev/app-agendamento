"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Scissors,
  MapPin,
  Clock,
  Check,
  ChevronRight,
  ChevronLeft,
  Calendar,
  User,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Flame,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";

interface OpeningDay {
  label: string;
  closed: boolean;
  open: string;
  close: string;
}

interface BarbershopConfig {
  slug?: string;
  name: string;
  slogan: string;
  address: string;
  logoUrl: string | null;
  whatsappNumber: string;
  slotDurationMin: number;
  cancelNoticeHours: number;
  openingHours: Record<string, OpeningDay>;
}

interface Barber {
  id: string;
  name: string;
  specialty: string;
  bio: string;
  photoUrl: string | null;
  workStart: string;
  workEnd: string;
  breakStart: string | null;
  breakEnd: string | null;
}

interface Service {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  durationMin: number;
}

interface WhatsAppSession {
  verified: boolean;
  phoneDisplay: string;
  knownName: string | null;
}

interface CreatedAppointment {
  id: string;
  manageToken: string;
  customerName: string;
  customerPhone: string;
  date: string;
  startTime: string;
  endTime: string;
  totalPriceCents: number;
  totalDurationMin: number;
  barber: Barber;
  services: Array<{ id: string; serviceName: string; priceCents: number }>;
}

const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTHS_SHORT = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatDateReadable(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return `${WEEKDAY_SHORT[dt.getDay()]}, ${String(d).padStart(2, "0")} de ${MONTHS_SHORT[m - 1]}`;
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

function buildNextDays(count: number, openingHours?: Record<string, OpeningDay>) {
  const days: Array<{
    dateStr: string;
    dayNum: string;
    weekday: string;
    month: string;
    closed: boolean;
  }> = [];
  const base = new Date();
  for (let i = 0; i < count; i++) {
    const dt = new Date(base);
    dt.setDate(base.getDate() + i);
    const y = dt.getFullYear();
    const m = dt.getMonth() + 1;
    const d = dt.getDate();
    const dateStr = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dow = dt.getDay();
    const closed = openingHours ? Boolean(openingHours[String(dow)]?.closed) : dow === 0 || dow === 1;
    days.push({
      dateStr,
      dayNum: String(d).padStart(2, "0"),
      weekday: i === 0 ? "Hoje" : WEEKDAY_SHORT[dow],
      month: MONTHS_SHORT[m - 1],
      closed,
    });
  }
  return days;
}

export default function BookingClient({ slug }: { slug?: string } = {}) {
  const searchParams = useSearchParams();
  const bookingToken = searchParams.get("t") || "";

  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<BarbershopConfig | null>(null);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [waSession, setWaSession] = useState<WhatsAppSession | null>(null);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedBarberId, setSelectedBarberId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<string>("");

  const [slotsLoading, setSlotsLoading] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [closedReason, setClosedReason] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [created, setCreated] = useState<{
    appointment: CreatedAppointment;
    manageUrl: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        if (slug) qs.set("slug", slug);
        if (bookingToken) qs.set("t", bookingToken);
        const url = qs.toString() ? `/api/bootstrap?${qs.toString()}` : "/api/bootstrap";
        const res = await fetch(url);
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(data.error || "Barbearia indisponível no momento.");
          return;
        }
        setConfig(data.config);
        setBarbers(data.barbers || []);
        setServices(data.services || []);
        setWaSession(data.whatsappSession || null);
        if (data.whatsappSession?.knownName) {
          setCustomerName(data.whatsappSession.knownName);
        }
        const days = buildNextDays(14, data.config?.openingHours);
        const firstOpen = days.find((d) => !d.closed);
        if (firstOpen) setSelectedDate(firstOpen.dateStr);
      } catch {
        setErrorMsg("Não foi possível carregar os dados da barbearia.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [bookingToken, slug]);

  const selectedServices = useMemo(
    () => services.filter((s) => selectedServiceIds.includes(s.id)),
    [services, selectedServiceIds]
  );

  const totalPriceCents = useMemo(
    () => selectedServices.reduce((acc, s) => acc + s.priceCents, 0),
    [selectedServices]
  );

  const totalDurationMin = useMemo(
    () => selectedServices.reduce((acc, s) => acc + s.durationMin, 0),
    [selectedServices]
  );

  const selectedBarber = useMemo(
    () => barbers.find((b) => b.id === selectedBarberId) || null,
    [barbers, selectedBarberId]
  );

  const nextDays = useMemo(
    () => buildNextDays(14, config?.openingHours),
    [config?.openingHours]
  );

  useEffect(() => {
    if (!selectedBarberId || !selectedDate || totalDurationMin <= 0) return;
    let active = true;
    async function fetchSlots() {
      setSlotsLoading(true);
      setSelectedTime("");
      setClosedReason(null);
      try {
        const res = await fetch(
          `/api/availability?barberId=${encodeURIComponent(selectedBarberId)}&date=${encodeURIComponent(selectedDate)}&durationMin=${totalDurationMin}`
        );
        const data = await res.json();
        if (!active) return;
        setAvailableSlots(data.slots || []);
        setClosedReason(data.closed ? data.closedReason || "Fechado neste dia." : null);
      } catch {
        if (active) setAvailableSlots([]);
      } finally {
        if (active) setSlotsLoading(false);
      }
    }
    fetchSlots();
    return () => {
      active = false;
    };
  }, [selectedBarberId, selectedDate, totalDurationMin]);

  function toggleService(id: string) {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone: waSession?.verified ? undefined : customerPhone,
          bookingToken: waSession?.verified ? bookingToken : undefined,
          barberId: selectedBarberId,
          date: selectedDate,
          startTime: selectedTime,
          serviceIds: selectedServiceIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Não foi possível confirmar o agendamento.");
        return;
      }
      setCreated(data);
    } catch {
      setErrorMsg("Erro de conexão ao confirmar agendamento.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#121212] text-[#F4F4F5] gap-3">
        <div className="w-10 h-10 rounded-full border-2 border-[#D97706] border-t-transparent animate-spin" />
        <p className="text-sm text-zinc-400">Carregando Navalha &amp; Brasa...</p>
      </div>
    );
  }

  if (created) {
    const appt = created.appointment;
    return (
      <div className="min-h-screen bg-[#121212] text-[#F4F4F5] px-4 py-8">
        <div className="max-w-lg mx-auto">
          <div className="bg-[#27272A] border border-[#D97706]/40 rounded-2xl p-6 shadow-2xl">
            <div className="flex flex-col items-center text-center mb-6">
              <div className="w-16 h-16 rounded-full bg-[#D97706]/15 border border-[#D97706] flex items-center justify-center mb-3">
                <CheckCircle2 className="w-9 h-9 text-[#D97706]" />
              </div>
              <h1 className="font-serif text-2xl font-bold text-[#F4F4F5]">
                Horário Confirmado!
              </h1>
              <p className="text-sm text-zinc-300 mt-1">
                Enviamos todos os detalhes do agendamento para o seu WhatsApp.
              </p>
            </div>

            <div className="bg-[#121212] rounded-xl p-4 space-y-3 border border-zinc-800 text-sm">
              <div className="flex justify-between items-start gap-2">
                <span className="text-zinc-400">Cliente</span>
                <span className="font-medium text-right">{appt.customerName}</span>
              </div>
              <div className="flex justify-between items-start gap-2">
                <span className="text-zinc-400">Profissional</span>
                <span className="font-medium text-right">{appt.barber.name}</span>
              </div>
              <div className="flex justify-between items-start gap-2">
                <span className="text-zinc-400">Data e Horário</span>
                <span className="font-medium text-[#D97706] text-right">
                  {formatDateReadable(appt.date)} • {appt.startTime} às {appt.endTime}
                </span>
              </div>
              <div className="border-t border-zinc-800 pt-3">
                <p className="text-zinc-400 mb-1.5">Serviços ({appt.totalDurationMin} min)</p>
                <ul className="space-y-1">
                  {appt.services.map((s) => (
                    <li key={s.id} className="flex justify-between">
                      <span>• {s.serviceName}</span>
                      <span className="text-zinc-300">{formatPrice(s.priceCents)}</span>
                    </li>
                  ))}
                </ul>
                <div className="flex justify-between font-semibold text-base mt-3 pt-2 border-t border-zinc-800">
                  <span>Total</span>
                  <span className="text-[#D97706]">{formatPrice(appt.totalPriceCents)}</span>
                </div>
              </div>
              {config && (
                <div className="border-t border-zinc-800 pt-3 flex items-start gap-2 text-zinc-300">
                  <MapPin className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                  <span>{config.address}</span>
                </div>
              )}
            </div>

            <div className="mt-4 p-3.5 rounded-xl bg-[#D97706]/15 border border-[#D97706]/40 flex items-start gap-2.5 text-xs sm:text-sm text-amber-100">
              <Clock className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
              <span>
                <strong>Importante:</strong> Por favor, chegue com{" "}
                <strong>10 minutos de antecedência</strong> ao horário agendado.
              </span>
            </div>

            <div className="mt-5 space-y-2.5">
              <Link
                href={created.manageUrl}
                className="w-full py-3 px-4 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
              >
                Gerenciar / Cancelar ou Reagendar
                <ExternalLink className="w-4 h-4" />
              </Link>
              <Link
                href={`/simulador?phone=${encodeURIComponent(appt.customerPhone)}${
                  config?.slug || slug
                    ? `&slug=${encodeURIComponent(config?.slug || slug || "")}`
                    : ""
                }`}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 font-medium text-sm flex items-center justify-center gap-2 transition"
              >
                <MessageCircle className="w-4 h-4" />
                Ver mensagem enviada no Simulador WhatsApp
              </Link>
              <button
                type="button"
                onClick={() => {
                  setCreated(null);
                  setStep(1);
                  setSelectedServiceIds([]);
                  setSelectedBarberId("");
                  setSelectedTime("");
                }}
                className="w-full py-2.5 text-sm text-zinc-400 hover:text-zinc-200 transition"
              >
                Fazer outro agendamento
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const stepsMeta = [
    { num: 1 as const, label: "Serviços" },
    { num: 2 as const, label: "Barbeiro" },
    { num: 3 as const, label: "Horário" },
    { num: 4 as const, label: "Confirmar" },
  ];

  return (
    <div className="min-h-screen bg-[#121212] text-[#F4F4F5] pb-32">
      {/* Header */}
      <header className="border-b border-zinc-800/80 bg-[#121212]/95 sticky top-0 z-30 backdrop-blur">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {config?.logoUrl ? (
                <img
                  src={config.logoUrl}
                  alt={config.name}
                  className="w-11 h-11 rounded-xl object-cover border border-[#D97706]/50 shadow-lg shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#D97706] to-[#92400E] flex items-center justify-center shadow-lg shadow-[#D97706]/20 shrink-0">
                  <Flame className="w-6 h-6 text-white" />
                </div>
              )}
              <div>
                <h1 className="font-serif text-lg sm:text-xl font-bold tracking-tight text-[#F4F4F5]">
                  {config?.name || "Barbearia Navalha & Brasa"}
                </h1>
                <p className="text-xs text-[#D97706] italic">
                  {config?.slogan || "Tradição no fio, precisão no corte."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={
                  config?.slug || slug
                    ? `/simulador?slug=${encodeURIComponent(config?.slug || slug || "")}`
                    : "/simulador"
                }
                title="Simulador WhatsApp"
                className="px-2.5 py-1.5 rounded-lg bg-[#27272A] hover:bg-zinc-700 text-xs text-emerald-400 border border-zinc-700 flex items-center gap-1.5 transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">WhatsApp</span>
              </Link>
              <Link
                href="/admin"
                title="Painel Administrativo"
                className="px-2.5 py-1.5 rounded-lg bg-[#27272A] hover:bg-zinc-700 text-xs text-zinc-300 border border-zinc-700 flex items-center gap-1.5 transition"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#D97706]" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            </div>
          </div>

          {config && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#D97706]" />
                {config.address}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#D97706]" />
                Ter–Sex 09h–20h • Sáb 08h–18h
              </span>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-5">
        {/* WhatsApp session banner */}
        {waSession?.verified ? (
          <div className="mb-5 px-4 py-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-center gap-3 text-sm">
            <MessageCircle className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <p className="text-emerald-200 font-medium">
                WhatsApp conectado: {waSession.phoneDisplay}
              </p>
              <p className="text-xs text-emerald-400/80">
                Não precisa de login — ao finalizar, enviaremos a confirmação direto no seu WhatsApp.
              </p>
            </div>
          </div>
        ) : (
          <div className="mb-5 px-4 py-3 rounded-xl bg-[#27272A]/70 border border-zinc-800 flex items-center justify-between gap-3 text-xs text-zinc-300">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[#D97706] shrink-0" />
              <span>
                Quer testar o fluxo completo vindo da bio do Instagram pelo WhatsApp?
              </span>
            </div>
            <Link
              href={
                config?.slug || slug
                  ? `/simulador?slug=${encodeURIComponent(config?.slug || slug || "")}`
                  : "/simulador"
              }
              className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/30 font-medium transition"
            >
              Abrir Simulador
            </Link>
          </div>
        )}

        {/* Stepper */}
        <div className="grid grid-cols-4 gap-2 mb-6">
          {stepsMeta.map((s) => {
            const isCurrent = step === s.num;
            const isDone = step > s.num;
            const canJump =
              s.num === 1 ||
              (s.num === 2 && selectedServiceIds.length > 0) ||
              (s.num === 3 && selectedServiceIds.length > 0 && Boolean(selectedBarberId)) ||
              (s.num === 4 &&
                selectedServiceIds.length > 0 &&
                Boolean(selectedBarberId) &&
                Boolean(selectedTime));

            return (
              <button
                key={s.num}
                type="button"
                disabled={!canJump}
                onClick={() => canJump && setStep(s.num)}
                className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl border text-xs transition ${
                  isCurrent
                    ? "bg-[#D97706]/15 border-[#D97706] text-[#F4F4F5] font-semibold"
                    : isDone
                    ? "bg-[#27272A] border-zinc-700 text-zinc-200 hover:border-[#D97706]/50"
                    : "bg-[#1A1A1D] border-zinc-800/80 text-zinc-500 cursor-not-allowed"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                    isCurrent
                      ? "bg-[#D97706] text-white"
                      : isDone
                      ? "bg-emerald-600 text-white"
                      : "bg-zinc-800 text-zinc-400"
                  }`}
                >
                  {isDone ? <Check className="w-3 h-3" /> : s.num}
                </span>
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-sm flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STEP 1: SERVICES */}
        {step === 1 && (
          <section className="space-y-3">
            <div className="flex items-end justify-between mb-1">
              <div>
                <h2 className="font-serif text-xl font-bold">Escolha os serviços</h2>
                <p className="text-xs text-zinc-400">
                  Você pode combinar mais de um serviço (30 min por serviço).
                </p>
              </div>
              {selectedServiceIds.length > 0 && (
                <span className="text-xs font-medium text-[#D97706]">
                  {selectedServiceIds.length} selecionado(s)
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              {services.map((service) => {
                const selected = selectedServiceIds.includes(service.id);
                return (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() => toggleService(service.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition flex items-start justify-between gap-4 ${
                      selected
                        ? "bg-[#27272A] border-[#D97706] ring-1 ring-[#D97706]/50"
                        : "bg-[#27272A]/60 border-zinc-800 hover:border-zinc-600"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Scissors className="w-4 h-4 text-[#D97706] shrink-0" />
                        <h3 className="font-semibold text-[#F4F4F5] text-sm sm:text-base">
                          {service.name}
                        </h3>
                      </div>
                      <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                        {service.description}
                      </p>
                      <div className="flex items-center gap-3 mt-2.5">
                        <span className="text-sm font-bold text-[#D97706]">
                          {formatPrice(service.priceCents)}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#121212] text-zinc-300 border border-zinc-700/70">
                          {service.durationMin} min
                        </span>
                      </div>
                    </div>

                    <div
                      className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 mt-1 transition ${
                        selected
                          ? "bg-[#D97706] border-[#D97706] text-white"
                          : "border-zinc-600 bg-[#121212]"
                      }`}
                    >
                      {selected && <Check className="w-4 h-4" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* STEP 2: BARBER */}
        {step === 2 && (
          <section className="space-y-3">
            <div className="mb-1">
              <h2 className="font-serif text-xl font-bold">Escolha o profissional</h2>
              <p className="text-xs text-zinc-400">
                Nossa equipe de especialistas da Navalha &amp; Brasa.
              </p>
            </div>

            <div className="space-y-3">
              {barbers.map((barber) => {
                const selected = selectedBarberId === barber.id;
                return (
                  <button
                    key={barber.id}
                    type="button"
                    onClick={() => {
                      setSelectedBarberId(barber.id);
                      setStep(3);
                    }}
                    className={`w-full text-left p-4 rounded-2xl border transition flex items-start gap-4 ${
                      selected
                        ? "bg-[#27272A] border-[#D97706] ring-1 ring-[#D97706]/50"
                        : "bg-[#27272A]/60 border-zinc-800 hover:border-zinc-600"
                    }`}
                  >
                    {barber.photoUrl ? (
                      <img
                        src={barber.photoUrl}
                        alt={barber.name}
                        className="w-16 h-16 rounded-full object-cover border-2 border-[#D97706]/70 shrink-0 shadow-md"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#D97706]/30 to-[#121212] border border-[#D97706]/60 flex items-center justify-center font-serif font-bold text-lg text-[#D97706] shrink-0">
                        {getInitials(barber.name)}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-base text-[#F4F4F5]">
                          {barber.name}
                        </h3>
                        <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                      </div>
                      <p className="text-xs font-medium text-[#D97706] mt-0.5">
                        {barber.specialty}
                      </p>
                      <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                        {barber.bio}
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-zinc-300">
                        <span className="px-2 py-0.5 rounded-md bg-[#121212] border border-zinc-800">
                          Turno: {barber.workStart}–{barber.workEnd}
                        </span>
                        {barber.breakStart && barber.breakEnd && (
                          <span className="px-2 py-0.5 rounded-md bg-[#121212] border border-zinc-800 text-zinc-400">
                            Pausa: {barber.breakStart}–{barber.breakEnd}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* STEP 3: DATE & TIME */}
        {step === 3 && (
          <section className="space-y-5">
            <div>
              <h2 className="font-serif text-xl font-bold">Escolha data e horário</h2>
              <p className="text-xs text-zinc-400">
                Profissional: <strong className="text-zinc-200">{selectedBarber?.name}</strong> •
                Duração total:{" "}
                <strong className="text-[#D97706]">
                  {totalDurationMin} min ({totalDurationMin / 30}{" "}
                  {totalDurationMin === 30 ? "bloco" : "blocos"} de 30 min)
                </strong>
              </p>
            </div>

            {/* Date strip */}
            <div>
              <label className="text-xs uppercase tracking-wider text-zinc-400 font-semibold flex items-center gap-1.5 mb-2.5">
                <Calendar className="w-3.5 h-3.5 text-[#D97706]" />
                Data
              </label>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {nextDays.map((d) => {
                  const isSelected = selectedDate === d.dateStr;
                  return (
                    <button
                      key={d.dateStr}
                      type="button"
                      disabled={d.closed}
                      onClick={() => setSelectedDate(d.dateStr)}
                      className={`shrink-0 w-16 py-2.5 rounded-xl border flex flex-col items-center transition ${
                        d.closed
                          ? "bg-[#1A1A1D] border-zinc-800/60 text-zinc-600 cursor-not-allowed opacity-60"
                          : isSelected
                          ? "bg-[#D97706] border-[#D97706] text-white shadow-lg shadow-[#D97706]/25"
                          : "bg-[#27272A] border-zinc-700/80 text-zinc-200 hover:border-[#D97706]/60"
                      }`}
                    >
                      <span className="text-[11px] uppercase">{d.weekday}</span>
                      <span className="text-lg font-bold leading-tight my-0.5">
                        {d.dayNum}
                      </span>
                      <span className="text-[10px]">
                        {d.closed ? "Fechado" : d.month}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Slots grid */}
            <div>
              <label className="text-xs uppercase tracking-wider text-zinc-400 font-semibold flex items-center gap-1.5 mb-2.5">
                <Clock className="w-3.5 h-3.5 text-[#D97706]" />
                Horários disponíveis
              </label>

              {slotsLoading ? (
                <div className="py-10 flex justify-center">
                  <div className="w-7 h-7 rounded-full border-2 border-[#D97706] border-t-transparent animate-spin" />
                </div>
              ) : closedReason ? (
                <div className="p-5 rounded-2xl bg-[#27272A]/60 border border-zinc-800 text-center text-sm text-zinc-400">
                  {closedReason}
                </div>
              ) : availableSlots.length === 0 ? (
                <div className="p-5 rounded-2xl bg-[#27272A]/60 border border-zinc-800 text-center text-sm text-zinc-400">
                  Não há horários consecutivos livres para {totalDurationMin} min neste dia com{" "}
                  {selectedBarber?.name}. Tente outra data ou profissional.
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {availableSlots.map((slot) => {
                    const isSelected = selectedTime === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => {
                          setSelectedTime(slot);
                          setStep(4);
                        }}
                        className={`py-3 rounded-xl border text-sm font-semibold transition ${
                          isSelected
                            ? "bg-[#D97706] border-[#D97706] text-white"
                            : "bg-[#27272A] border-zinc-700/80 text-[#F4F4F5] hover:border-[#D97706]"
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* STEP 4: CONFIRMATION FORM */}
        {step === 4 && (
          <section>
            <div className="mb-4">
              <h2 className="font-serif text-xl font-bold">Finalizar Agendamento</h2>
              <p className="text-xs text-zinc-400">
                Confira os dados abaixo e informe seu nome para confirmar.
              </p>
            </div>

            <div className="bg-[#27272A] border border-zinc-700/80 rounded-2xl p-4 mb-5 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-400">Profissional</span>
                <span className="font-semibold">{selectedBarber?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Data e Horário</span>
                <span className="font-semibold text-[#D97706]">
                  {formatDateReadable(selectedDate)} às {selectedTime}
                </span>
              </div>
              <div className="border-t border-zinc-700/70 pt-3 space-y-1.5">
                {selectedServices.map((s) => (
                  <div key={s.id} className="flex justify-between text-xs sm:text-sm">
                    <span className="text-zinc-200">
                      • {s.name} ({s.durationMin} min)
                    </span>
                    <span className="text-zinc-300">{formatPrice(s.priceCents)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold text-base pt-2 border-t border-zinc-700/70">
                  <span>Total ({totalDurationMin} min)</span>
                  <span className="text-[#D97706]">{formatPrice(totalPriceCents)}</span>
                </div>
              </div>
            </div>

            <form onSubmit={handleConfirm} className="space-y-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-zinc-300 font-semibold mb-1.5">
                  Seu Nome *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    placeholder="Como prefere ser chamado?"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#27272A] border border-zinc-700 focus:border-[#D97706] focus:outline-none text-[#F4F4F5] placeholder:text-zinc-500 text-sm"
                  />
                </div>
              </div>

              {!waSession?.verified && (
                <div>
                  <label className="block text-xs uppercase tracking-wider text-zinc-300 font-semibold mb-1.5">
                    Seu WhatsApp (com DDD) *
                  </label>
                  <div className="relative">
                    <MessageCircle className="w-4 h-4 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      placeholder="(11) 99999-8888"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#27272A] border border-zinc-700 focus:border-[#D97706] focus:outline-none text-[#F4F4F5] placeholder:text-zinc-500 text-sm"
                    />
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    Usado apenas para enviar sua confirmação e link de cancelamento no WhatsApp.
                  </p>
                </div>
              )}

              <p className="text-xs text-zinc-400 bg-[#1A1A1D] border border-zinc-800 rounded-xl p-3">
                Cancelamentos ou reagendamentos sem custo podem ser feitos pelo link enviado no
                WhatsApp com até{" "}
                <strong className="text-zinc-200">
                  {config?.cancelNoticeHours ?? 2} horas
                </strong>{" "}
                de antecedência.
              </p>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-5 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white font-bold text-sm sm:text-base shadow-lg shadow-[#D97706]/25 transition flex items-center justify-center gap-2"
              >
                {submitting ? "Confirmando..." : "Confirmar Agendamento"}
                {!submitting && <Check className="w-5 h-5" />}
              </button>
            </form>
          </section>
        )}
      </main>

      {/* Sticky bottom bar for Steps 1-3 */}
      {step < 4 && (
        <div className="fixed bottom-0 inset-x-0 bg-[#18181B]/95 backdrop-blur border-t border-zinc-800 px-4 py-3 z-30">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s))}
                className="px-3.5 py-2.5 rounded-xl bg-[#27272A] hover:bg-zinc-700 text-zinc-200 text-sm font-medium flex items-center gap-1 transition"
              >
                <ChevronLeft className="w-4 h-4" />
                Voltar
              </button>
            ) : (
              <div className="text-xs sm:text-sm">
                {selectedServiceIds.length > 0 ? (
                  <>
                    <p className="font-bold text-[#D97706]">
                      {formatPrice(totalPriceCents)}
                    </p>
                    <p className="text-zinc-400 text-xs">
                      {selectedServiceIds.length} serviço(s) • {totalDurationMin} min
                    </p>
                  </>
                ) : (
                  <p className="text-zinc-400">Selecione ao menos 1 serviço</p>
                )}
              </div>
            )}

            {step === 1 && (
              <button
                type="button"
                disabled={selectedServiceIds.length === 0}
                onClick={() => setStep(2)}
                className="px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center gap-1.5 transition"
              >
                Escolher Barbeiro
                <ChevronRight className="w-4 h-4" />
              </button>
            )}

            {step === 2 && (
              <div className="text-right text-xs text-zinc-400">
                Toque no profissional desejado
              </div>
            )}

            {step === 3 && (
              <button
                type="button"
                disabled={!selectedTime}
                onClick={() => setStep(4)}
                className="px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center gap-1.5 transition"
              >
                Continuar
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
