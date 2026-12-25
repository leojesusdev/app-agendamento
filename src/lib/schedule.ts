export interface DayOpeningHours {
  label: string;
  closed: boolean;
  open: string;
  close: string;
}

export type OpeningHoursMap = Record<string, DayOpeningHours>;

export const WEEKDAY_NAMES_PT = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function intervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number
): boolean {
  return startA < endB && startB < endA;
}

export interface ClosedDateEntry {
  date: string; // YYYY-MM-DD
  reason?: string;
}

export const DEFAULT_HOLIDAY_MM_DD: Record<string, string> = {
  "01-01": "Feriado de Ano Novo",
  "12-25": "Feriado de Natal",
};

export const DEFAULT_OPENING_HOURS: OpeningHoursMap = {
  "0": { label: "Domingo", closed: true, open: "09:00", close: "18:00" },
  "1": { label: "Segunda-feira", closed: true, open: "09:00", close: "19:00" },
  "2": { label: "Terça-feira", closed: false, open: "09:00", close: "19:00" },
  "3": { label: "Quarta-feira", closed: false, open: "09:00", close: "19:00" },
  "4": { label: "Quinta-feira", closed: false, open: "09:00", close: "19:00" },
  "5": { label: "Sexta-feira", closed: false, open: "09:00", close: "19:00" },
  "6": { label: "Sábado", closed: false, open: "09:00", close: "18:00" },
};

export function parseOpeningHours(json: string): OpeningHoursMap {
  try {
    return JSON.parse(json) as OpeningHoursMap;
  } catch {
    return { ...DEFAULT_OPENING_HOURS };
  }
}

export function parseClosedDates(json?: string | null): ClosedDateEntry[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const list: ClosedDateEntry[] = [];
    for (const item of parsed) {
      if (typeof item === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item)) {
        if (!seen.has(item)) {
          seen.add(item);
          list.push({ date: item, reason: "Data fechada pela barbearia" });
        }
      } else if (
        item &&
        typeof item === "object" &&
        typeof item.date === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(item.date)
      ) {
        if (!seen.has(item.date)) {
          seen.add(item.date);
          list.push({
            date: item.date,
            reason:
              typeof item.reason === "string" && item.reason.trim()
                ? item.reason.trim().slice(0, 80)
                : "Data fechada pela barbearia",
          });
        }
      }
    }
    return list.sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
}

export function getClosedDateReason(
  dateStr: string,
  closedDates?: ClosedDateEntry[]
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  if (closedDates && closedDates.length > 0) {
    const custom = closedDates.find((c) => c.date === dateStr);
    if (custom) {
      return custom.reason || "A barbearia estará fechada nesta data.";
    }
  }
  const mmdd = dateStr.slice(5);
  if (DEFAULT_HOLIDAY_MM_DD[mmdd]) {
    return `A barbearia permanece fechada no ${DEFAULT_HOLIDAY_MM_DD[mmdd]}.`;
  }
  return null;
}

const SHORT_WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function formatShortHour(hhmm: string): string {
  const [h, m] = hhmm.split(":");
  if (!h) return hhmm;
  return m && m !== "00" ? `${h}h${m}` : `${h}h`;
}

/**
 * Generates a concise, single-source-of-truth opening hours summary from openingHours config.
 * Example: "Ter–Sex 09h–19h • Sáb 08h–18h"
 */
export function formatOpeningHoursSummary(
  openingHours?: OpeningHoursMap | null
): string {
  if (!openingHours) return "";
  const order = [1, 2, 3, 4, 5, 6, 0];
  const groups: Array<{ days: number[]; range: string }> = [];

  for (const dow of order) {
    const d = openingHours[String(dow)];
    if (!d || d.closed) continue;
    const range = `${formatShortHour(d.open)}–${formatShortHour(d.close)}`;
    const prev = groups[groups.length - 1];
    if (prev && prev.range === range) {
      prev.days.push(dow);
    } else {
      groups.push({ days: [dow], range });
    }
  }

  if (groups.length === 0) return "Consulte horários de funcionamento";

  return groups
    .map((g) => {
      if (g.days.length === 1) {
        return `${SHORT_WEEKDAYS[g.days[0]]} ${g.range}`;
      }
      if (g.days.length === 2) {
        return `${SHORT_WEEKDAYS[g.days[0]]} e ${SHORT_WEEKDAYS[g.days[1]]} ${g.range}`;
      }
      return `${SHORT_WEEKDAYS[g.days[0]]}–${SHORT_WEEKDAYS[g.days[g.days.length - 1]]} ${g.range}`;
    })
    .join(" • ");
}

export function getDayOfWeekFromDateStr(dateStr: string): number {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day).getDay();
}

export function getTodayDateBR(): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

export function getCurrentMinutesBR(): number {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export function isAppointmentInFutureBR(
  dateStr: string,
  startTime: string
): boolean {
  const today = getTodayDateBR();
  if (dateStr > today) return true;
  if (dateStr < today) return false;
  return timeToMinutes(startTime) > getCurrentMinutesBR();
}

export function formatDateBR(dateStr: string): string {
  const [year, month, day] = dateStr.split("-");
  return `${day}/${month}/${year}`;
}

export function formatDateWithWeekdayBR(dateStr: string): string {
  const dow = getDayOfWeekFromDateStr(dateStr);
  return `${WEEKDAY_NAMES_PT[dow]}, ${formatDateBR(dateStr)}`;
}

export function formatPriceBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
}

export function formatPhoneDisplay(raw: string): string {
  const digits = normalizePhone(raw);
  const local = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return raw;
}

export interface SlotAvailabilityParams {
  date: string;
  totalDurationMin: number;
  slotDurationMin: number;
  openingHours: OpeningHoursMap;
  closedDates?: ClosedDateEntry[];
  barber: {
    workStart: string;
    workEnd: string;
    breakStart: string | null;
    breakEnd: string | null;
    workDaysJson?: string | null;
  };
  existingAppointments: Array<{
    id: string;
    startTime: string;
    endTime: string;
  }>;
  blocks: Array<{
    startTime: string;
    endTime: string;
  }>;
  excludeAppointmentId?: string;
}

export function getAvailableSlots(params: SlotAvailabilityParams): {
  closed: boolean;
  closedReason?: string;
  slots: string[];
} {
  const {
    date,
    totalDurationMin,
    slotDurationMin,
    openingHours,
    closedDates,
    barber,
    existingAppointments,
    blocks,
    excludeAppointmentId,
  } = params;

  const today = getTodayDateBR();
  if (date < today) {
    return { closed: true, closedReason: "Data anterior a hoje.", slots: [] };
  }

  const holidayOrClosedReason = getClosedDateReason(date, closedDates);
  if (holidayOrClosedReason) {
    return {
      closed: true,
      closedReason: holidayOrClosedReason,
      slots: [],
    };
  }

  const dow = getDayOfWeekFromDateStr(date);
  const shopDay = openingHours[String(dow)];
  if (!shopDay || shopDay.closed) {
    return {
      closed: true,
      closedReason: `A barbearia permanece fechada aos(às) ${WEEKDAY_NAMES_PT[dow]}s.`,
      slots: [],
    };
  }

  if (barber.workDaysJson) {
    try {
      const workDays = JSON.parse(barber.workDaysJson) as number[];
      if (Array.isArray(workDays) && workDays.length > 0 && !workDays.includes(dow)) {
        return {
          closed: true,
          closedReason: `Este profissional não atende aos(às) ${WEEKDAY_NAMES_PT[dow]}s.`,
          slots: [],
        };
      }
    } catch {
      // ignora JSON inválido e segue com o horário da loja
    }
  }

  const effectiveStart = Math.max(
    timeToMinutes(shopDay.open),
    timeToMinutes(barber.workStart)
  );
  const effectiveEnd = Math.min(
    timeToMinutes(shopDay.close),
    timeToMinutes(barber.workEnd)
  );

  if (effectiveStart + totalDurationMin > effectiveEnd) {
    return { closed: false, slots: [] };
  }

  const breakStartMin = barber.breakStart ? timeToMinutes(barber.breakStart) : null;
  const breakEndMin = barber.breakEnd ? timeToMinutes(barber.breakEnd) : null;

  const busyIntervals: Array<[number, number]> = [];

  if (breakStartMin !== null && breakEndMin !== null) {
    busyIntervals.push([breakStartMin, breakEndMin]);
  }

  for (const b of blocks) {
    busyIntervals.push([timeToMinutes(b.startTime), timeToMinutes(b.endTime)]);
  }

  for (const appt of existingAppointments) {
    if (excludeAppointmentId && appt.id === excludeAppointmentId) continue;
    busyIntervals.push([timeToMinutes(appt.startTime), timeToMinutes(appt.endTime)]);
  }

  const isToday = date === today;
  const nowMinutes = isToday ? getCurrentMinutesBR() : -1;

  const slots: string[] = [];
  for (
    let start = effectiveStart;
    start + totalDurationMin <= effectiveEnd;
    start += slotDurationMin
  ) {
    if (isToday && start <= nowMinutes) {
      continue;
    }

    const end = start + totalDurationMin;
    const hasConflict = busyIntervals.some(([bStart, bEnd]) =>
      intervalsOverlap(start, end, bStart, bEnd)
    );

    if (!hasConflict) {
      slots.push(minutesToTime(start));
    }
  }

  return { closed: false, slots };
}

export function canModifyAppointment(
  date: string,
  startTime: string,
  cancelNoticeHours: number
): { allowed: boolean; hoursRemaining: number } {
  const apptDate = new Date(`${date}T${startTime}:00-03:00`);
  const diffMs = apptDate.getTime() - Date.now();
  const hoursRemaining = diffMs / (1000 * 60 * 60);
  return {
    allowed: hoursRemaining >= cancelNoticeHours,
    hoursRemaining,
  };
}
