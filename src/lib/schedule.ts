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

export function parseOpeningHours(json: string): OpeningHoursMap {
  try {
    return JSON.parse(json) as OpeningHoursMap;
  } catch {
    return {
      "0": { label: "Domingo", closed: true, open: "09:00", close: "18:00" },
      "1": { label: "Segunda-feira", closed: true, open: "09:00", close: "20:00" },
      "2": { label: "Terça-feira", closed: false, open: "09:00", close: "20:00" },
      "3": { label: "Quarta-feira", closed: false, open: "09:00", close: "20:00" },
      "4": { label: "Quinta-feira", closed: false, open: "09:00", close: "20:00" },
      "5": { label: "Sexta-feira", closed: false, open: "09:00", close: "20:00" },
      "6": { label: "Sábado", closed: false, open: "08:00", close: "18:00" },
    };
  }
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
  barber: {
    workStart: string;
    workEnd: string;
    breakStart: string | null;
    breakEnd: string | null;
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
    barber,
    existingAppointments,
    blocks,
    excludeAppointmentId,
  } = params;

  const today = getTodayDateBR();
  if (date < today) {
    return { closed: true, closedReason: "Data anterior a hoje.", slots: [] };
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
