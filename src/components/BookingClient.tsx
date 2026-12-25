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
  Sparkles,
  Flame,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import {
  formatBrazilianPhoneMask,
  validatePublicBookingCustomer,
} from "@/lib/validation";
import {
  type ClosedDateEntry,
  formatOpeningHoursSummary,
  getClosedDateReason,
} from "@/lib/schedule";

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
  closedDates?: ClosedDateEntry[];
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
  expiredOrInvalid?: boolean;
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

function buildNextDays(
  count: number,
  openingHours?: Record<string, OpeningDay>,
  closedDates?: ClosedDateEntry[]
) {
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
    const weekdayClosed = openingHours
      ? Boolean(openingHours[String(dow)]?.closed)
      : dow === 0 || dow === 1;
    const holidayOrCustomClosed = Boolean(getClosedDateReason(dateStr, closedDates));
    days.push({
      dateStr,
      dayNum: String(d).padStart(2, "0"),
      weekday: i === 0 ? "Hoje" : WEEKDAY_SHORT[dow],
      month: MONTHS_SHORT[m - 1],
      closed: weekdayClosed || holidayOrCustomClosed,
    });
  }
  return days;
}

function parseHHMM(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatHHMM(mins: number): string {
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
}

function buildShiftSlots(
  barber: Barber | null | undefined,
  config: BarbershopConfig | null,
  dateStr: string,
  availableSlots: string[]
): string[] {
  if (!barber || !config) return availableSlots;
  const step = Math.max(15, config.slotDurationMin || 30);
  const [y, m, d] = dateStr.split("-").map(Number);
  const dow = y && m && d ? new Date(y, m - 1, d).getDay() : -1;
  const openDay = dow >= 0 ? config.openingHours?.[String(dow)] : undefined;
  const startMin = Math.max(
    parseHHMM(barber.workStart || "09:00"),
    openDay?.open ? parseHHMM(openDay.open) : 0
  );
  const endMin = Math.min(
    parseHHMM(barber.workEnd || "19:00"),
    openDay?.close ? parseHHMM(openDay.close) : 24 * 60
  );

  const set = new Set<string>(availableSlots);
  for (let cur = startMin; cur + step <= endMin; cur += step) {
    set.add(formatHHMM(cur));
  }
  return Array.from(set).sort();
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

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [step]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePopState = (event: PopStateEvent) => {
      const targetStep = event.state?.bookingStep;
      if (
        targetStep === 1 ||
        targetStep === 2 ||
        targetStep === 3 ||
        targetStep === 4
      ) {
        setStep(targetStep);
      } else {
        setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : 1));
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function navigateStep(next: 1 | 2 | 3 | 4) {
    setStep(next);
    if (typeof window !== "undefined") {
      window.history.pushState({ bookingStep: next }, "");
    }
  }
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedBarberId, setSelectedBarberId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<string>("");

  const [slotsLoading, setSlotsLoading] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [closedReason, setClosedReason] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [created, setCreated] = useState<{
    appointment: CreatedAppointment;
    manageUrl: string;
    whatsappConfirmationSent?: boolean;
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
    () => buildNextDays(14, config?.openingHours, config?.closedDates),
    [config?.openingHours, config?.closedDates]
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

  const customerValidation = useMemo(
    () =>
      validatePublicBookingCustomer({
        customerName,
        customerPhone,
        requirePhone: !waSession?.verified,
      }),
    [customerName, customerPhone, waSession?.verified]
  );

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setNameTouched(true);
    setPhoneTouched(true);
    if (!customerValidation.valid) {
      setErrorMsg(
        customerValidation.nameError ||
          customerValidation.phoneError ||
          "Verifique os dados informados."
      );
      return;
    }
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
        <p className="text-sm text-zinc-400">Carregando barbearia...</p>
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
                {created.whatsappConfirmationSent
                  ? "Enviamos todos os detalhes do agendamento para o seu WhatsApp."
                  : "Guarde o resumo abaixo e o link de gerenciamento. A barbearia ainda não confirmou o envio pelo WhatsApp."}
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
              {config?.whatsappNumber && (
                <a
                  href={`https://wa.me/${config.whatsappNumber.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 font-medium text-sm flex items-center justify-center gap-2 transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  Falar com a barbearia no WhatsApp
                </a>
              )}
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

  if (!loading && config && (services.length === 0 || barbers.length === 0)) {
    return (
      <div className="min-h-screen bg-[#121212] text-[#F4F4F5] px-4 py-10">
        <div className="max-w-lg mx-auto bg-[#27272A] border border-zinc-800 rounded-2xl p-6 text-center">
          <h1 className="font-serif text-2xl font-bold">{config.name}</h1>
          <p className="text-sm text-zinc-300 mt-3">
            O agendamento online desta barbearia está em configuração e abre em
            breve. Fale com a barbearia pelo WhatsApp para marcar seu horário.
          </p>
          {config.whatsappNumber && (
            <a
              href={`https://wa.me/${config.whatsappNumber.replace(/\D/g, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white"
            >
              Falar com a barbearia no WhatsApp
            </a>
          )}
        </div>
      </div>
    );
  }

  const stepsMeta = [
    { num: 1 as const, label: "Serviço" },
    { num: 2 as const, label: "Barbeiro" },
    { num: 3 as const, label: "Horário" },
    { num: 4 as const, label: "Confirmar" },
  ];

  return (
    <div className="min-h-screen barber-grain-surface text-[var(--md-on-surface)] pb-32">
      {/* Subtle barbershop brand accent hairline (3px) */}
      <div className="h-[3px] w-full barber-pole-accent" aria-hidden="true" />

      {/* Storefront Hero with real barbershop photography */}
      <header className="storefront-hero-dark relative overflow-hidden border-b border-[var(--md-outline-variant)] bg-[#1E1B18]">
        <div className="absolute inset-0">
          <img
            src="/images/barbershop-hero.jpg"
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover object-center opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#161412] via-[#161412]/80 to-[#161412]/55" />
        </div>

        <div className="relative max-w-2xl mx-auto px-4 pt-4 pb-6">
          <div className="flex items-center justify-end gap-2 mb-5">
            <ThemeToggle className="!bg-[#1E1B18]/85 !border-[#4E4740] !text-[#F5F2ED]" />
          </div>

          <div className="flex items-center gap-4">
            {config?.logoUrl ? (
              <img
                src={config.logoUrl}
                alt={config.name}
                className="w-16 h-16 rounded-[10px] object-cover border-2 border-[#D97706]/60 shadow-xl shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-[10px] bg-[#26221E] border border-[#D97706]/50 flex items-center justify-center shadow-xl shrink-0">
                <Flame className="w-7 h-7 text-[#F59E0B]" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F2ED] leading-tight">
                {config?.name || "Barbearia"}
              </h1>
              <p className="hero-slogan text-sm text-[#F59E0B] mt-0.5 font-medium">
                {config?.slogan || "Agende seu horário online."}
              </p>
            </div>
          </div>

          {config && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-[#D6CFC6]">
              {config.address && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[var(--md-primary)] shrink-0" />
                  <span>{config.address}</span>
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[var(--md-primary)] shrink-0" />
                <span>{formatOpeningHoursSummary(config.openingHours)}</span>
              </span>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-5">
        {/* WhatsApp session banner */}
        {waSession?.verified && (
          <div className="mb-5 px-4 py-3 rounded-[10px] bg-[var(--md-success-container)] border border-emerald-500/40 flex items-center gap-3 text-sm">
            <MessageCircle className="w-5 h-5 text-[var(--md-success)] shrink-0" />
            <div>
              <p className="text-[#ECFDF5] font-semibold">
                WhatsApp conectado: {waSession.phoneDisplay}
              </p>
              <p className="text-xs text-[#A7F3D0]">
                Ao finalizar, enviaremos a confirmação direto no seu WhatsApp.
              </p>
            </div>
          </div>
        )}
        {waSession?.expiredOrInvalid && (
          <div
            role="alert"
            className="mb-5 px-4 py-3 rounded-[10px] bg-amber-950/50 border border-amber-500/40 flex items-start gap-3 text-sm text-amber-100"
          >
            <AlertCircle className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Link de agendamento expirado ou já utilizado</p>
              <p className="text-xs text-amber-200/90 mt-0.5">
                Por segurança, links enviados no WhatsApp são de uso único e têm validade curta.
                Solicite um novo link pelo WhatsApp ou informe seu número ao confirmar.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-5 p-4 rounded-[10px] bg-[var(--md-error-container)] border border-red-500/40 text-red-100 text-sm flex items-start gap-2.5"
          >
            <AlertCircle className="w-5 h-5 text-[var(--md-error)] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {config && services.length === 0 && !errorMsg && (
          <div className="p-6 rounded-[10px] bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] text-center space-y-2">
            <Scissors className="w-8 h-8 text-[var(--md-primary)] mx-auto opacity-80" />
            <p className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
              Nenhum serviço disponível no momento
            </p>
            <p className="text-sm text-[var(--md-on-surface-variant)]">
              Esta barbearia ainda não cadastrou serviços para agendamento online.
            </p>
          </div>
        )}

        {/* Numbered M3 Stepper (somente quando houver serviços cadastrados) */}
        {config && services.length > 0 && (
          <nav aria-label="Etapas do agendamento" className="grid grid-cols-4 gap-2 mb-6">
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
                  aria-current={isCurrent ? "step" : undefined}
                  onClick={() => canJump && setStep(s.num)}
                  className={`min-h-[56px] flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-[10px] border text-xs transition ${
                    isCurrent
                      ? "bg-[var(--md-primary-container)] border-[#F59E0B] text-[var(--md-on-surface)] font-bold"
                      : isDone
                      ? "bg-[var(--md-surface-container)] border-[var(--md-outline)] text-[var(--md-on-surface)] hover:border-[#D97706]"
                      : "bg-[var(--md-surface)] border-[var(--md-outline-variant)] text-[var(--md-on-surface-muted)] cursor-not-allowed"
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                      isCurrent
                        ? "bg-[#F59E0B] text-[#1A1308]"
                        : isDone
                        ? "bg-emerald-600 text-white"
                        : "bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)]"
                    }`}
                  >
                    {isDone ? <Check className="w-3 h-3" /> : s.num}
                  </span>
                  <span className="truncate max-w-full">{s.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* STEP 1: SERVICES */}
        {config && services.length > 0 && step === 1 && (
          <section className="space-y-3">
            <div className="flex items-end justify-between gap-2 mb-1">
              <div>
                <h2 className="font-serif text-2xl font-bold text-[var(--md-on-surface)]">
                  1. Escolha os serviços
                </h2>
                <p className="text-sm text-[var(--md-on-surface-variant)]">
                  Combine um ou mais serviços para o seu atendimento.
                </p>
              </div>
              {selectedServiceIds.length > 0 && (
                <span className="shrink-0 rounded-md bg-[var(--md-primary-container)] border border-[#F59E0B]/40 px-2.5 py-1 text-xs font-bold text-[var(--md-primary)]">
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
                    aria-pressed={selected}
                    onClick={() => toggleService(service.id)}
                    className={`w-full min-h-[76px] text-left p-4 rounded-[10px] border transition flex items-start justify-between gap-4 ${
                      selected
                        ? "bg-[var(--md-primary-container)] border-[#F59E0B] ring-1 ring-[#F59E0B]/50"
                        : "bg-[var(--md-surface-container)] border-[var(--md-outline-variant)] hover:border-[var(--md-outline)]"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {selected ? (
                          <span className="w-5 h-5 rounded-full bg-[#F59E0B] text-[#1A1308] flex items-center justify-center shrink-0">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        ) : (
                          <Scissors className="w-4 h-4 text-[var(--md-on-surface-variant)] shrink-0" />
                        )}
                        <h3 className="font-semibold text-[var(--md-on-surface)] text-base">
                          {service.name}
                        </h3>
                      </div>
                      <p className="text-sm text-[var(--md-on-surface-variant)] mt-1 leading-relaxed">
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
                Nossa equipe de especialistas{" "}{config?.name ? ` da ${config.name}` : ""}.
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
                      navigateStep(3);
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
                <strong className="text-[#D97706]">{totalDurationMin} min</strong>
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
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <label className="text-xs uppercase tracking-wider text-[var(--md-on-surface-variant)] font-semibold flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[var(--md-primary)]" />
                  Horários disponíveis
                </label>
                {/* Legenda clara dos estados */}
                <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--md-on-surface-variant)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm border border-[var(--md-outline)] bg-[var(--md-surface-container)]" />
                    Disponível
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--md-primary)] font-medium">
                    <Check className="w-3.5 h-3.5" />
                    Selecionado
                  </span>
                  <span className="inline-flex items-center gap-1.5 opacity-60 line-through">
                    Indisponível
                  </span>
                </div>
              </div>

              {slotsLoading ? (
                <div className="py-10 flex flex-col items-center justify-center gap-2">
                  <div className="w-7 h-7 rounded-full border-2 border-[#D97706] border-t-transparent animate-spin" />
                  <span className="text-xs text-[var(--md-on-surface-variant)]">
                    Buscando horários...
                  </span>
                </div>
              ) : closedReason ? (
                <div className="p-5 rounded-[10px] bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] text-center text-sm text-[var(--md-on-surface-variant)]">
                  {closedReason}
                </div>
              ) : availableSlots.length === 0 ? (
                <div className="p-5 rounded-[10px] bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] text-center text-sm text-[var(--md-on-surface-variant)]">
                  Não há horários consecutivos livres para {totalDurationMin} min neste dia com{" "}
                  {selectedBarber?.name}. Tente outra data ou profissional.
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {buildShiftSlots(
                    selectedBarber,
                    config,
                    selectedDate,
                    availableSlots
                  ).map((slot) => {
                    const isAvailable = availableSlots.includes(slot);
                    const isSelected = isAvailable && selectedTime === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={!isAvailable}
                        aria-pressed={isSelected}
                        onClick={() => {
                          if (!isAvailable) return;
                          setSelectedTime(slot);
                          navigateStep(4);
                        }}
                        className={`min-h-[48px] px-2 rounded-lg border text-sm font-semibold transition flex items-center justify-center gap-1.5 ${
                          isSelected
                            ? "bg-[var(--md-primary-container)] border-[#F59E0B] text-[var(--md-on-surface)] ring-1 ring-[#F59E0B]/60"
                            : isAvailable
                            ? "bg-[var(--md-surface-container)] border-[var(--md-outline-variant)] text-[var(--md-on-surface)] hover:border-[#D97706]"
                            : "bg-[var(--md-surface)] border-[var(--md-outline-variant)]/50 text-[var(--md-on-surface-muted)] opacity-45 line-through cursor-not-allowed"
                        }`}
                      >
                        {isSelected && (
                          <Check className="w-4 h-4 text-[var(--md-primary)] shrink-0" />
                        )}
                        <span>{slot}</span>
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
              <h2 className="font-serif text-2xl font-bold text-[var(--md-on-surface)]">
                4. Finalizar Agendamento
              </h2>
              <p className="text-sm text-[var(--md-on-surface-variant)]">
                Confira o resumo abaixo e informe seu nome para confirmar.
              </p>
            </div>

            <div className="bg-[var(--md-surface-container)] border border-[var(--md-outline)] rounded-[10px] p-4 sm:p-5 mb-5 space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-[var(--md-on-surface-variant)]">Barbeiro</span>
                <span className="font-semibold text-right text-[var(--md-on-surface)]">
                  {selectedBarber?.name}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[var(--md-on-surface-variant)]">Data e Horário</span>
                <span className="font-semibold text-right text-[var(--md-primary)]">
                  {formatDateReadable(selectedDate)} às {selectedTime}
                </span>
              </div>
              {config?.address && (
                <div className="flex justify-between gap-3">
                  <span className="text-[var(--md-on-surface-variant)] shrink-0">Endereço</span>
                  <span className="font-medium text-right text-[var(--md-on-surface)]">
                    {config.address}
                  </span>
                </div>
              )}
              <div className="border-t border-[var(--md-outline-variant)] pt-3 space-y-2">
                {selectedServices.map((s) => (
                  <div key={s.id} className="flex justify-between gap-2 text-sm">
                    <span className="text-[var(--md-on-surface)]">
                      • {s.name}{" "}
                      <span className="text-xs text-[var(--md-on-surface-variant)]">
                        ({s.durationMin} min)
                      </span>
                    </span>
                    <span className="font-semibold text-[var(--md-primary)] shrink-0">
                      {formatPrice(s.priceCents)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between items-baseline font-bold text-base pt-2.5 border-t border-[var(--md-outline-variant)]">
                  <span>Total ({totalDurationMin} min)</span>
                  <span className="text-lg text-[var(--md-primary)]">
                    {formatPrice(totalPriceCents)}
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={handleConfirm} className="space-y-4">
              <div>
                <label
                  htmlFor="booking-customer-name"
                  className="block text-xs uppercase tracking-wider text-[var(--md-on-surface-variant)] font-semibold mb-1.5"
                >
                  Seu Nome *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[var(--md-on-surface-variant)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="booking-customer-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    placeholder="Como prefere ser chamado?"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (!nameTouched) setNameTouched(true);
                    }}
                    onBlur={() => setNameTouched(true)}
                    aria-invalid={Boolean(nameTouched && customerValidation.nameError)}
                    className={`w-full min-h-[48px] pl-10 pr-4 py-3 rounded-lg bg-[var(--md-surface-container)] border focus:outline-none text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] text-sm ${
                      nameTouched && customerValidation.nameError
                        ? "border-red-500 focus:border-red-400"
                        : "border-[var(--md-outline)] focus:border-[#F59E0B]"
                    }`}
                  />
                </div>
                {nameTouched && customerValidation.nameError && (
                  <p className="text-xs text-red-400 mt-1.5 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {customerValidation.nameError}
                  </p>
                )}
              </div>

              {!waSession?.verified && (
                <div>
                  <label
                    htmlFor="booking-customer-phone"
                    className="block text-xs uppercase tracking-wider text-[var(--md-on-surface-variant)] font-semibold mb-1.5"
                  >
                    Seu WhatsApp (com DDD) *
                  </label>
                  <div className="relative">
                    <MessageCircle className="w-4 h-4 text-[var(--md-success)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="booking-customer-phone"
                      type="tel"
                      inputMode="numeric"
                      required
                      placeholder="(11) 99999-8888"
                      value={customerPhone}
                      onChange={(e) => {
                        setCustomerPhone(formatBrazilianPhoneMask(e.target.value));
                        if (!phoneTouched) setPhoneTouched(true);
                      }}
                      onBlur={() => setPhoneTouched(true)}
                      aria-invalid={Boolean(phoneTouched && customerValidation.phoneError)}
                      className={`w-full min-h-[48px] pl-10 pr-4 py-3 rounded-lg bg-[var(--md-surface-container)] border focus:outline-none text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] text-sm ${
                        phoneTouched && customerValidation.phoneError
                          ? "border-red-500 focus:border-red-400"
                          : "border-[var(--md-outline)] focus:border-[#F59E0B]"
                      }`}
                    />
                  </div>
                  {phoneTouched && customerValidation.phoneError ? (
                    <p className="text-xs text-red-400 mt-1.5 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {customerValidation.phoneError}
                    </p>
                  ) : (
                    <p className="text-xs text-[var(--md-on-surface-variant)] mt-1.5">
                      Usado apenas para enviar sua confirmação e link de cancelamento no WhatsApp.
                    </p>
                  )}
                </div>
              )}

              <p className="text-xs sm:text-sm text-[var(--md-on-surface-variant)] bg-[var(--md-surface)] border border-[var(--md-outline-variant)] rounded-lg p-3.5">
                Cancelamentos ou reagendamentos sem custo podem ser feitos pelo link enviado no
                WhatsApp com até{" "}
                <strong className="text-[var(--md-on-surface)]">
                  {config?.cancelNoticeHours ?? 2} horas
                </strong>{" "}
                de antecedência.
              </p>

              <p className="text-xs text-[var(--md-on-surface-variant)] leading-relaxed">
                Ao confirmar, você concorda com os{" "}
                <Link href="/termos" target="_blank" className="text-[var(--md-primary)] underline">
                  Termos de Uso
                </Link>{" "}
                e a{" "}
                <Link href="/privacidade" target="_blank" className="text-[var(--md-primary)] underline">
                  Política de Privacidade (LGPD)
                </Link>
                .
              </p>

              <button
                type="submit"
                disabled={submitting || !customerValidation.valid}
                className="w-full min-h-[52px] py-3.5 px-5 rounded-lg bg-[#D97706] hover:bg-[#F59E0B] disabled:opacity-45 disabled:cursor-not-allowed text-[#1A1308] font-bold text-base shadow-lg shadow-[#D97706]/20 transition flex items-center justify-center gap-2"
              >
                {submitting ? "Confirmando..." : "Confirmar Agendamento"}
                {!submitting && <Check className="w-5 h-5" />}
              </button>
            </form>
          </section>
        )}
      </main>

      {/* Sticky bottom summary bar for Steps 1-3 */}
      {config && services.length > 0 && step < 4 && (
        <div className="fixed bottom-0 inset-x-0 bg-[var(--md-surface)]/95 backdrop-blur border-t border-[var(--md-outline)] px-4 py-3 z-30 shadow-2xl">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
            {step > 1 ? (
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s))}
                  className="min-h-[48px] px-3.5 rounded-lg bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-container-high)] border border-[var(--md-outline)] text-[var(--md-on-surface)] text-sm font-semibold flex items-center gap-1 transition shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Voltar
                </button>
                <div className="hidden sm:block text-xs truncate">
                  <p className="font-bold text-[var(--md-primary)]">
                    {formatPrice(totalPriceCents)}
                  </p>
                  <p className="text-[var(--md-on-surface-variant)]">
                    {selectedServiceIds.length}{" "}
                    {selectedServiceIds.length === 1 ? "serviço" : "serviços"} •{" "}
                    {totalDurationMin} min
                  </p>
                </div>
              </div>
            ) : (
              <div className="text-xs sm:text-sm">
                {selectedServiceIds.length > 0 ? (
                  <>
                    <p className="font-bold text-base text-[var(--md-primary)]">
                      {formatPrice(totalPriceCents)}
                    </p>
                    <p className="text-[var(--md-on-surface-variant)] text-xs">
                      {selectedServiceIds.length}{" "}
                      {selectedServiceIds.length === 1 ? "serviço" : "serviços"} •{" "}
                      {totalDurationMin} min
                    </p>
                  </>
                ) : (
                  <p className="text-[var(--md-on-surface-variant)]">
                    Selecione ao menos 1 serviço
                  </p>
                )}
              </div>
            )}

            {step === 1 && (
              <button
                type="button"
                disabled={selectedServiceIds.length === 0}
                onClick={() => navigateStep(2)}
                className="min-h-[48px] px-5 rounded-lg bg-[#D97706] hover:bg-[#F59E0B] disabled:opacity-40 disabled:cursor-not-allowed text-[#1A1308] font-bold text-sm flex items-center gap-1.5 transition shrink-0"
              >
                Escolher Barbeiro
                <ChevronRight className="w-4 h-4" />
              </button>
            )}

            {step === 2 && (
              <div className="text-right text-xs sm:text-sm text-[var(--md-on-surface-variant)]">
                Toque no profissional desejado
              </div>
            )}

            {step === 3 && (
              <button
                type="button"
                disabled={!selectedTime}
                onClick={() => navigateStep(4)}
                className="min-h-[48px] px-5 rounded-lg bg-[#D97706] hover:bg-[#F59E0B] disabled:opacity-40 disabled:cursor-not-allowed text-[#1A1308] font-bold text-sm flex items-center gap-1.5 transition shrink-0"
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
