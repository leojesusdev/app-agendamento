"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  MapPin,
  Scissors,
  Sparkles,
} from "lucide-react";
import {
  getPasswordChecks,
  RegisterFieldErrors,
  validateRegistrationFields,
} from "@/lib/validation";
import { slugifyBarbershopName } from "@/lib/tenant";
import ThemeToggle from "@/components/ThemeToggle";

const BRAZIL_STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO",
  "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI",
  "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
];

function formatCepInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

function buildNormalizedAddress(parts: {
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  stateUf: string;
  cep: string;
}): string {
  const street = parts.street.trim();
  const number = parts.number.trim();
  const complement = parts.complement.trim();
  const neighborhood = parts.neighborhood.trim();
  const city = parts.city.trim();
  const stateUf = parts.stateUf.trim().toUpperCase();
  const cepDigits = parts.cep.replace(/\D/g, "");
  const cepFormatted =
    cepDigits.length === 8
      ? `${cepDigits.slice(0, 5)}-${cepDigits.slice(5)}`
      : parts.cep.trim();

  const segments: string[] = [];
  if (street) {
    const streetLine = number ? `${street}, nº ${number}` : street;
    segments.push(complement ? `${streetLine} (${complement})` : streetLine);
  }
  if (neighborhood) segments.push(neighborhood);
  if (city && stateUf) {
    segments.push(`${city} - ${stateUf}`);
  } else if (city) {
    segments.push(city);
  } else if (stateUf) {
    segments.push(stateUf);
  }
  if (cepFormatted) segments.push(`CEP ${cepFormatted}`);

  return segments.join(", ");
}

interface AddressFieldErrors {
  cep?: string;
  street?: string;
  number?: string;
  neighborhood?: string;
  city?: string;
  stateUf?: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const [barbershopName, setBarbershopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [confirmPasswordError, setConfirmPasswordError] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");

  // Endereço normalizado
  const [cep, setCep] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [stateUf, setStateUf] = useState("");
  const [cepLoading, setCepLoading] = useState(false);
  const [cepHint, setCepHint] = useState("");
  const [addressErrors, setAddressErrors] = useState<AddressFieldErrors>({});

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});

  useEffect(() => {
    document.title = "Criar Conta — Corte Agendado";
  }, []);

  const slug = useMemo(
    () => slugifyBarbershopName(barbershopName),
    [barbershopName]
  );
  const pwdChecks = useMemo(() => getPasswordChecks(password), [password]);
  const normalizedAddress = useMemo(
    () =>
      buildNormalizedAddress({
        street,
        number,
        complement,
        neighborhood,
        city,
        stateUf,
        cep,
      }),
    [street, number, complement, neighborhood, city, stateUf, cep]
  );
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "";
  const previewHost =
    typeof window !== "undefined" ? window.location.host : "";

  function clearFieldError(field: keyof RegisterFieldErrors) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function clearAddressError(field: keyof AddressFieldErrors) {
    if (addressErrors[field]) {
      setAddressErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  async function lookupCep(rawCep: string) {
    const digits = rawCep.replace(/\D/g, "");
    if (digits.length !== 8) return;
    setCepLoading(true);
    setCepHint("");
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      if (!res.ok) {
        setCepHint("Não foi possível consultar o CEP agora. Preencha manualmente.");
        return;
      }
      const data = await res.json();
      if (data.erro) {
        setCepHint("CEP não encontrado. Confira os números ou preencha manualmente.");
        return;
      }
      if (data.logradouro) {
        setStreet(data.logradouro);
        clearAddressError("street");
      }
      if (data.bairro) {
        setNeighborhood(data.bairro);
        clearAddressError("neighborhood");
      }
      if (data.localidade) {
        setCity(data.localidade);
        clearAddressError("city");
      }
      if (data.uf && BRAZIL_STATES.includes(String(data.uf).toUpperCase())) {
        setStateUf(String(data.uf).toUpperCase());
        clearAddressError("stateUf");
      }
      setCepHint("Endereço preenchido automaticamente pelo CEP.");
    } catch {
      setCepHint("Não foi possível consultar o CEP agora. Preencha manualmente.");
    } finally {
      setCepLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setConfirmPasswordError("");

    const nextAddrErrors: AddressFieldErrors = {};
    const cepDigits = cep.replace(/\D/g, "");
    const addressStarted = Boolean(
      cepDigits || street.trim() || number.trim() || neighborhood.trim() || city.trim() || stateUf.trim()
    );
    if (addressStarted && cepDigits.length !== 8) {
      nextAddrErrors.cep = "Informe um CEP válido com 8 dígitos.";
    }
    if (addressStarted && street.trim().length < 2) {
      nextAddrErrors.street = "Informe o nome da rua / logradouro.";
    }
    if (addressStarted && !number.trim()) {
      nextAddrErrors.number = "Informe o número (ou S/N).";
    }
    if (addressStarted && neighborhood.trim().length < 2) {
      nextAddrErrors.neighborhood = "Informe o bairro.";
    }
    if (addressStarted && city.trim().length < 2) {
      nextAddrErrors.city = "Informe a cidade.";
    }
    if (addressStarted && !BRAZIL_STATES.includes(stateUf.trim().toUpperCase())) {
      nextAddrErrors.stateUf = "Selecione o estado (UF).";
    }

    const validation = validateRegistrationFields({
      barbershopName,
      ownerName,
      email,
      password,
      whatsappNumber,
      address: normalizedAddress,
    });

    let confirmErr = "";
    if (!confirmPassword) {
      confirmErr = "Confirme sua senha.";
    } else if (confirmPassword !== password) {
      confirmErr = "As senhas não coincidem.";
    }

    if (
      !validation.valid ||
      confirmErr ||
      Object.keys(nextAddrErrors).length > 0
    ) {
      setFieldErrors(validation.errors);
      setConfirmPasswordError(confirmErr);
      setAddressErrors(nextAddrErrors);
      setError("Corrija os campos destacados abaixo para criar sua conta.");
      return;
    }

    setFieldErrors({});
    setConfirmPasswordError("");
    setAddressErrors({});
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          barbershopName,
          ownerName,
          email,
          password,
          whatsappNumber,
          address: normalizedAddress,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        }
        setError(data.error || "Não foi possível criar a conta.");
        return;
      }
      router.push("/admin");
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 px-4 py-10 text-zinc-100">
      <div className="mx-auto max-w-lg">
        <div className="mb-6 flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 text-sm text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar para o início
          </Link>
          <ThemeToggle />
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Scissors className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">
                Criar conta da barbearia
              </h1>
              <p className="text-xs text-amber-400">
                <Sparkles className="mr-1 inline h-3.5 w-3.5" />
                14 dias grátis • R$ 49,99/mês após o teste
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                Nome da Barbearia *
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={barbershopName}
                onChange={(e) => {
                  setBarbershopName(e.target.value);
                  clearFieldError("barbershopName");
                }}
                placeholder="Ex: Barbearia Dom Pedro"
                className={`w-full rounded-xl border bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500 ${
                  fieldErrors.barbershopName
                    ? "border-red-500/70"
                    : "border-zinc-800"
                }`}
              />
              {fieldErrors.barbershopName && (
                <p className="mt-1.5 text-xs text-red-400">
                  {fieldErrors.barbershopName}
                </p>
              )}
              {slug && !fieldErrors.barbershopName && (
                <div className="mt-2 flex items-start gap-2 rounded-lg bg-zinc-950/80 px-3 py-2 text-xs text-zinc-400">
                  <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span className="break-all">
                    Seu link de agendamento:{" "}
                    <strong className="text-amber-300">
                      {rootDomain
                        ? `${slug}.${rootDomain}`
                        : `${previewHost}/b/${slug}`}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                Seu Nome (Responsável) *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={ownerName}
                onChange={(e) => {
                  setOwnerName(e.target.value);
                  clearFieldError("ownerName");
                }}
                placeholder="Ex: João Silva"
                className={`w-full rounded-xl border bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500 ${
                  fieldErrors.ownerName ? "border-red-500/70" : "border-zinc-800"
                }`}
              />
              {fieldErrors.ownerName && (
                <p className="mt-1.5 text-xs text-red-400">
                  {fieldErrors.ownerName}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                E-mail de Acesso *
              </label>
              <input
                type="email"
                required
                maxLength={120}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearFieldError("email");
                }}
                placeholder="voce@barbearia.com"
                className={`w-full rounded-xl border bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500 ${
                  fieldErrors.email ? "border-red-500/70" : "border-zinc-800"
                }`}
              />
              {fieldErrors.email && (
                <p className="mt-1.5 text-xs text-red-400">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                  Senha *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    maxLength={72}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError("password");
                      if (confirmPasswordError) setConfirmPasswordError("");
                    }}
                    placeholder="Mínimo 12 caracteres"
                    className={`w-full min-h-[48px] rounded-xl border bg-zinc-950 pl-4 pr-12 py-3 text-sm text-white outline-none focus:border-amber-500 ${
                      fieldErrors.password
                        ? "border-red-500/70"
                        : "border-zinc-800"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-amber-400 transition"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1.5 text-xs text-red-400">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                  Confirmar Senha *
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    required
                    maxLength={72}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (confirmPasswordError) setConfirmPasswordError("");
                    }}
                    placeholder="Repita a senha"
                    className={`w-full min-h-[48px] rounded-xl border bg-zinc-950 pl-4 pr-12 py-3 text-sm text-white outline-none focus:border-amber-500 ${
                      confirmPasswordError ||
                      (confirmPassword.length > 0 && confirmPassword !== password)
                        ? "border-red-500/70"
                        : confirmPassword.length > 0 && confirmPassword === password
                        ? "border-emerald-500/70"
                        : "border-zinc-800"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={
                      showConfirmPassword
                        ? "Ocultar confirmação de senha"
                        : "Mostrar confirmação de senha"
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-amber-400 transition"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {confirmPasswordError ? (
                  <p className="mt-1.5 text-xs text-red-400">
                    {confirmPasswordError}
                  </p>
                ) : confirmPassword.length > 0 && confirmPassword !== password ? (
                  <p className="mt-1.5 text-xs text-red-400">
                    As senhas não coincidem.
                  </p>
                ) : confirmPassword.length > 0 && confirmPassword === password ? (
                  <p className="mt-1.5 text-xs text-emerald-400 flex items-center gap-1">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    Senhas conferem
                  </p>
                ) : null}
              </div>
            </div>

            {/* Requisitos da senha */}
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                Requisitos da senha
              </p>
              <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                {[
                  { ok: pwdChecks.minLength, label: "Mínimo de 12 caracteres" },
                  { ok: pwdChecks.hasLetter, label: "Pelo menos 1 letra" },
                  { ok: pwdChecks.hasNumber, label: "Pelo menos 1 número" },
                  {
                    ok: pwdChecks.notWeak,
                    label: "Sem sequências óbvias (12345)",
                  },
                ].map((req) => (
                  <div
                    key={req.label}
                    className={`flex items-center gap-1.5 ${
                      req.ok ? "text-emerald-400" : "text-zinc-500"
                    }`}
                  >
                    {req.ok ? (
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Circle className="h-3 w-3 shrink-0" />
                    )}
                    <span>{req.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                WhatsApp da Barbearia
              </label>
              <input
                type="tel"
                inputMode="tel"
                maxLength={20}
                value={whatsappNumber}
                onChange={(e) => {
                  setWhatsappNumber(e.target.value);
                  clearFieldError("whatsappNumber");
                }}
                placeholder="(11) 99999-9999"
                className={`w-full min-h-[48px] rounded-xl border bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500 ${
                  fieldErrors.whatsappNumber
                    ? "border-red-500/70"
                    : "border-zinc-800"
                }`}
              />
              {fieldErrors.whatsappNumber && (
                <p className="mt-1.5 text-xs text-red-400">
                  {fieldErrors.whatsappNumber}
                </p>
              )}
            </div>

            {/* Endereço normalizado */}
            <div className="space-y-3 rounded-2xl border border-zinc-800/90 bg-zinc-950/50 p-4">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-amber-400 shrink-0" />
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-300">
                  Endereço da Barbearia (opcional)
                </p>
                <p className="text-[11px] text-zinc-500">
                  Pode preencher depois, nas Configurações do painel.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                    CEP
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={9}
                      value={cep}
                      onChange={(e) => {
                        const formatted = formatCepInput(e.target.value);
                        setCep(formatted);
                        clearAddressError("cep");
                        clearFieldError("address");
                        if (formatted.replace(/\D/g, "").length === 8) {
                          lookupCep(formatted);
                        } else {
                          setCepHint("");
                        }
                      }}
                      placeholder="00000-000"
                      className={`w-full min-h-[48px] rounded-xl border bg-zinc-950 pl-4 pr-10 py-3 text-sm text-white outline-none focus:border-amber-500 ${
                        addressErrors.cep ? "border-red-500/70" : "border-zinc-800"
                      }`}
                    />
                    {cepLoading && (
                      <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-amber-400" />
                    )}
                  </div>
                  {addressErrors.cep && (
                    <p className="mt-1 text-xs text-red-400">{addressErrors.cep}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                    Rua / Logradouro
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={street}
                    onChange={(e) => {
                      setStreet(e.target.value);
                      clearAddressError("street");
                      clearFieldError("address");
                    }}
                    placeholder="Ex: Rua das Acácias"
                    className={`w-full min-h-[48px] rounded-xl border bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500 ${
                      addressErrors.street ? "border-red-500/70" : "border-zinc-800"
                    }`}
                  />
                  {addressErrors.street && (
                    <p className="mt-1 text-xs text-red-400">
                      {addressErrors.street}
                    </p>
                  )}
                </div>
              </div>

              {cepHint && (
                <p className="text-xs text-amber-300">{cepHint}</p>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                    Número
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    value={number}
                    onChange={(e) => {
                      setNumber(e.target.value);
                      clearAddressError("number");
                      clearFieldError("address");
                    }}
                    placeholder="Ex: 412 ou S/N"
                    className={`w-full min-h-[48px] rounded-xl border bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500 ${
                      addressErrors.number ? "border-red-500/70" : "border-zinc-800"
                    }`}
                  />
                  {addressErrors.number && (
                    <p className="mt-1 text-xs text-red-400">
                      {addressErrors.number}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                    Complemento (Opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={complement}
                    onChange={(e) => {
                      setComplement(e.target.value);
                      clearFieldError("address");
                    }}
                    placeholder="Ex: Loja 02, Sala 3"
                    className="w-full min-h-[48px] rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-6">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                    Bairro
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={neighborhood}
                    onChange={(e) => {
                      setNeighborhood(e.target.value);
                      clearAddressError("neighborhood");
                      clearFieldError("address");
                    }}
                    placeholder="Ex: Centro"
                    className={`w-full min-h-[48px] rounded-xl border bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500 ${
                      addressErrors.neighborhood
                        ? "border-red-500/70"
                        : "border-zinc-800"
                    }`}
                  />
                  {addressErrors.neighborhood && (
                    <p className="mt-1 text-xs text-red-400">
                      {addressErrors.neighborhood}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                    Cidade
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={city}
                    onChange={(e) => {
                      setCity(e.target.value);
                      clearAddressError("city");
                      clearFieldError("address");
                    }}
                    placeholder="Ex: São Paulo"
                    className={`w-full min-h-[48px] rounded-xl border bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500 ${
                      addressErrors.city ? "border-red-500/70" : "border-zinc-800"
                    }`}
                  />
                  {addressErrors.city && (
                    <p className="mt-1 text-xs text-red-400">
                      {addressErrors.city}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-1">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                    UF
                  </label>
                  <select
                    value={stateUf}
                    onChange={(e) => {
                      setStateUf(e.target.value);
                      clearAddressError("stateUf");
                      clearFieldError("address");
                    }}
                    className={`w-full min-h-[48px] rounded-xl border bg-zinc-950 px-2.5 py-3 text-sm text-white outline-none focus:border-amber-500 ${
                      addressErrors.stateUf
                        ? "border-red-500/70"
                        : "border-zinc-800"
                    }`}
                  >
                    <option value="">--</option>
                    {BRAZIL_STATES.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf}
                      </option>
                    ))}
                  </select>
                  {addressErrors.stateUf && (
                    <p className="mt-1 text-xs text-red-400">
                      {addressErrors.stateUf}
                    </p>
                  )}
                </div>
              </div>

              {fieldErrors.address && (
                <p className="text-xs text-red-400">{fieldErrors.address}</p>
              )}

              {normalizedAddress && (
                <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/60 px-3 py-2 text-xs text-zinc-300">
                  <span className="text-zinc-400">Endereço formatado: </span>
                  <strong className="text-amber-300">{normalizedAddress}</strong>
                </div>
              )}
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Ao criar sua conta, você concorda com nossos{" "}
              <Link href="/termos" target="_blank" className="text-amber-400 underline hover:text-amber-300">
                Termos de Uso
              </Link>{" "}
              e nossa{" "}
              <Link href="/privacidade" target="_blank" className="text-amber-400 underline hover:text-amber-300">
                Política de Privacidade (LGPD)
              </Link>
              .
            </p>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3.5 text-sm font-bold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {loading
                ? "Criando barbearia..."
                : "Criar minha barbearia (14 dias grátis)"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-zinc-400">
            Já tem uma conta?{" "}
            <Link
              href="/admin"
              className="font-semibold text-amber-400 hover:underline"
            >
              Entrar no painel
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
