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
  "87654321",
  "01234567",
  "password",
  "password1",
  "password123",
  "senha123",
  "senha1234",
  "admin123",
  "admin1234",
  "qwerty123",
  "qwertyui",
  "abc12345",
  "abcd1234",
  "barbearia1",
  "barbearia123",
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

export function getPasswordChecks(password: string) {
  const minLength = password.length >= 8;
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
    errors.password = "A senha deve ter pelo menos 8 caracteres.";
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
  if (address.length > 160) {
    errors.address = "O endereço deve ter no máximo 160 caracteres.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    slug,
    normalizedWhatsapp: wa.normalized,
  };
}
