import { isValidSlug, slugifyBarbershopName } from "./tenant";

export interface RegisterFields {
  barbershopName: string;
  ownerName: string;
  email: string;
  password: string;
  whatsappNumber?: string;
  address?: string;
}

export type RegisterFieldErrors = Partial<Record<keyof RegisterFields, string>>;

const COMMON_WEAK_PASSWORDS = new Set([
  "12345678",
  "123456789",
  "1234567890",
  "123456789012",
  "87654321",
  "01234567",
  "password",
  "password1",
  "password123",
  "password1234",
  "senha123",
  "senha1234",
  "senha1234567",
  "admin123",
  "admin1234",
  "admin1234567",
  "qwerty123",
  "qwertyui",
  "qwertyuiop12",
  "abc12345",
  "abcd1234",
  "barbearia1",
  "barbearia123",
  "barbearia1234",
  "corteagendado",
  "corteagendado1",
  "corteagendado123",
]);

function hasObviousSequence(str: string): boolean {
  const lower = str.toLowerCase();
  // Todos os caracteres iguais (ex: aaaaaaaa ou 11111111)
  if (/^(.)\1+$/.test(lower)) return true;

  // Sequências crescentes ou decrescentes de 5+ caracteres (ex: 12345, 54321, abcde)
  const sequences = [
    "0123456789",
    "9876543210",
    "abcdefghijklmnopqrstuvwxyz",
    "zyxwvutsrqponmlkjihgfedcba",
    "qwertyuiop",
    "asdfghjkl",
    "zxcvbnm",
  ];
  for (const seq of sequences) {
    for (let i = 0; i <= seq.length - 5; i++) {
      const sub = seq.slice(i, i + 5);
      if (lower.includes(sub)) return true;
    }
  }
  return false;
}

export const MIN_PASSWORD_LENGTH = 12;

export function getPasswordChecks(password: string) {
  const minLength = password.length >= MIN_PASSWORD_LENGTH;
  const hasLetter = /[a-zA-ZÀ-ÿ]/.test(password);
  const hasNumber = /\d/.test(password);
  const notWeak =
    password.length > 0 &&
    !COMMON_WEAK_PASSWORDS.has(password.toLowerCase()) &&
    !hasObviousSequence(password);

  return {
    minLength,
    hasLetter,
    hasNumber,
    notWeak,
    isValid: minLength && hasLetter && hasNumber && notWeak && password.length <= 72,
  };
}

export function validatePassword(password: string): string | null {
  const pwd = getPasswordChecks(password);
  if (!pwd.minLength) {
    return `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  if (password.length > 72) {
    return "A senha deve ter no máximo 72 caracteres.";
  }
  if (!pwd.hasLetter || !pwd.hasNumber) {
    return "A senha deve combinar letras e números (não pode ser só números ou só letras).";
  }
  if (!pwd.notWeak) {
    return "Senha muito fraca, comum ou com sequência óbvia. Escolha uma senha mais segura.";
  }
  return null;
}

const HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validateBarberSchedule(params: {
  workStart: string;
  workEnd: string;
  breakStart?: string | null;
  breakEnd?: string | null;
  commissionPct?: number;
}): string | null {
  const { workStart, workEnd, breakStart, breakEnd, commissionPct } = params;

  if (!HHMM_REGEX.test(workStart) || !HHMM_REGEX.test(workEnd)) {
    return "Informe horários de turno válidos no formato HH:MM.";
  }
  if (workStart >= workEnd) {
    return "Turno inválido: o horário de término deve ser maior que o horário de início.";
  }

  const hasBreakStart = Boolean(breakStart && breakStart.trim());
  const hasBreakEnd = Boolean(breakEnd && breakEnd.trim());

  if (hasBreakStart !== hasBreakEnd) {
    return "Para definir pausa/almoço, informe tanto o início quanto o fim da pausa.";
  }

  if (hasBreakStart && hasBreakEnd && breakStart && breakEnd) {
    if (!HHMM_REGEX.test(breakStart) || !HHMM_REGEX.test(breakEnd)) {
      return "Informe horários de pausa válidos no formato HH:MM.";
    }
    if (breakStart >= breakEnd) {
      return "Pausa inválida: o fim da pausa deve ser maior que o início.";
    }
    if (breakStart < workStart || breakEnd > workEnd) {
      return `A pausa (${breakStart}–${breakEnd}) deve estar dentro do turno do barbeiro (${workStart}–${workEnd}).`;
    }
  }

  if (commissionPct !== undefined) {
    if (!Number.isFinite(commissionPct) || commissionPct < 0 || commissionPct > 100) {
      return "A comissão deve ser um número entre 0% e 100%.";
    }
  }

  return null;
}

export function validateWhatsAppInput(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, normalized: "" };
  }

  // Rejeita letras ou caracteres inválidos
  if (/[a-zA-ZÀ-ÿ]/.test(trimmed)) {
    return {
      valid: false,
      normalized: "",
      error: "O WhatsApp não pode conter letras. Informe apenas números com DDD.",
    };
  }

  if (!/^[\d\s()+-]+$/.test(trimmed)) {
    return {
      valid: false,
      normalized: "",
      error: "Use apenas números, espaços, parênteses ou hífen no WhatsApp.",
    };
  }

  const digits = trimmed.replace(/\D/g, "");

  if (digits.length < 10) {
    return {
      valid: false,
      normalized: "",
      error: "Número muito curto. Informe DDD + número (ex: 11 99999-9999).",
    };
  }

  if (digits.length > 13) {
    return {
      valid: false,
      normalized: "",
      error: "Número muito longo. Informe apenas DDD + número (10 ou 11 dígitos).",
    };
  }

  // Se tiver 12 ou 13 dígitos, precisa começar com 55 (Brasil)
  if ((digits.length === 12 || digits.length === 13) && !digits.startsWith("55")) {
    return {
      valid: false,
      normalized: "",
      error: "Número inválido. Use DDD + número (10 ou 11 dígitos) ou +55 + DDD + número.",
    };
  }

  const localDigits =
    (digits.length === 12 || digits.length === 13) && digits.startsWith("55")
      ? digits.slice(2)
      : digits;

  if (localDigits.length < 10 || localDigits.length > 11) {
    return {
      valid: false,
      normalized: "",
      error: "Informe um número brasileiro válido com DDD (10 ou 11 dígitos).",
    };
  }

  // Bloqueia todos dígitos iguais (ex: 11111111111)
  if (/^(\d)\1+$/.test(localDigits)) {
    return {
      valid: false,
      normalized: "",
      error: "Informe um número de WhatsApp real.",
    };
  }

  const normalized = digits.startsWith("55") && digits.length >= 12 ? digits : `55${localDigits}`;
  return { valid: true, normalized };
}

export function validateRegistrationFields(input: RegisterFields): {
  valid: boolean;
  errors: RegisterFieldErrors;
  slug: string;
  normalizedWhatsapp: string;
} {
  const errors: RegisterFieldErrors = {};

  const barbershopName = input.barbershopName.trim();
  const ownerName = input.ownerName.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  const address = (input.address || "").trim();

  // 1. Nome da Barbearia
  if (barbershopName.length < 3) {
    errors.barbershopName = "O nome da barbearia deve ter pelo menos 3 caracteres.";
  } else if (barbershopName.length > 60) {
    errors.barbershopName = "O nome da barbearia deve ter no máximo 60 caracteres.";
  } else if (!/^[a-zA-ZÀ-ÿ0-9\s&'.\-/]+$/.test(barbershopName)) {
    errors.barbershopName =
      "Use apenas letras, números, espaços e símbolos simples (&, -, ', .).";
  } else if ((barbershopName.match(/[&'.\-/]/g) || []).length > 4) {
    errors.barbershopName = "Evite excesso de símbolos no nome da barbearia.";
  }

  const slug = slugifyBarbershopName(barbershopName);
  if (!errors.barbershopName && !isValidSlug(slug)) {
    errors.barbershopName =
      "Esse nome gera um subdomínio inválido ou reservado. Escolha outro nome.";
  }

  // 2. Nome do responsável
  if (ownerName.length < 2) {
    errors.ownerName = "Informe o seu nome (mínimo 2 caracteres).";
  } else if (ownerName.length > 80) {
    errors.ownerName = "O nome deve ter no máximo 80 caracteres.";
  } else if (!/^[a-zA-ZÀ-ÿ\s'.\-]+$/.test(ownerName)) {
    errors.ownerName = "O nome deve conter apenas letras e espaços.";
  }

  // 3. E-mail
  if (!email) {
    errors.email = "Informe o e-mail de acesso.";
  } else if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = "Informe um e-mail válido (ex: voce@barbearia.com).";
  }

  // 4. Senha
  const pwd = getPasswordChecks(password);
  if (!pwd.minLength) {
    errors.password = `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  } else if (password.length > 72) {
    errors.password = "A senha deve ter no máximo 72 caracteres.";
  } else if (!pwd.hasLetter || !pwd.hasNumber) {
    errors.password = "A senha deve combinar letras e números (não pode ser só números ou só letras).";
  } else if (!pwd.notWeak) {
    errors.password =
      "Senha muito fraca ou com sequência óbvia (ex: 12345678). Escolha uma senha mais segura.";
  }

  // 5. WhatsApp
  const wa = validateWhatsAppInput(input.whatsappNumber || "");
  if (!wa.valid && wa.error) {
    errors.whatsappNumber = wa.error;
  }

  // 6. Endereço
  if (address.length > 240) {
    errors.address = "O endereço deve ter no máximo 240 caracteres.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    slug,
    normalizedWhatsapp: wa.normalized,
  };
}

export function formatBrazilianPhoneMask(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("55") && digits.length > 11) {
    digits = digits.slice(2);
  }
  digits = digits.slice(0, 11);
  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function validatePublicBookingCustomer(params: {
  customerName: string;
  customerPhone?: string;
  requirePhone?: boolean;
}): {
  valid: boolean;
  nameError?: string;
  phoneError?: string;
  normalizedPhone: string;
} {
  const name = (params.customerName || "").trim();
  let nameError: string | undefined;
  let phoneError: string | undefined;
  let normalizedPhone = "";

  if (name.length < 2) {
    nameError = "Informe seu nome completo (mínimo 2 letras).";
  } else if (name.length > 80) {
    nameError = "O nome deve ter no máximo 80 caracteres.";
  } else if (!/^[a-zA-ZÀ-ÿ\s'.\-]+$/.test(name)) {
    nameError = "O nome deve conter apenas letras e espaços.";
  }

  const rawPhone = (params.customerPhone || "").trim();
  if (params.requirePhone || rawPhone) {
    if (!rawPhone) {
      phoneError = "Informe seu WhatsApp com DDD.";
    } else if (/[a-zA-ZÀ-ÿ]/.test(rawPhone)) {
      phoneError = "O WhatsApp não pode conter letras. Digite apenas números com DDD.";
    } else if (!/^[\d\s()+-]+$/.test(rawPhone)) {
      phoneError = "Informe apenas números válidos com DDD no WhatsApp.";
    } else {
      const digits = rawPhone.replace(/\D/g, "");
      const local =
        digits.startsWith("55") && (digits.length === 12 || digits.length === 13)
          ? digits.slice(2)
          : digits;
      const ddd = Number(local.slice(0, 2));
      if (local.length < 10 || local.length > 11 || ddd < 11 || ddd > 99) {
        phoneError = "Informe um WhatsApp brasileiro válido com DDD (ex: (11) 99999-8888).";
      } else if (/^(\d)\1+$/.test(local)) {
        phoneError = "Número de WhatsApp inválido.";
      } else {
        normalizedPhone = `55${local}`;
      }
    }
  }

  return {
    valid: !nameError && !phoneError,
    nameError,
    phoneError,
    normalizedPhone,
  };
}
