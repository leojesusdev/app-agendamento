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
  const [address, setAddress] = useState("");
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
  const rootDomain =
    process.env.NEXT_PUBLIC_ROOT_DOMAIN || "seudominio.com.br";

  function clearFieldError(field: keyof RegisterFieldErrors) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setConfirmPasswordError("");

    const validation = validateRegistrationFields({
      barbershopName,
      ownerName,
      email,
      password,
      whatsappNumber,
      address,
    });

    let confirmErr = "";
    if (!confirmPassword) {
      confirmErr = "Confirme sua senha.";
    } else if (confirmPassword !== password) {
      confirmErr = "As senhas não coincidem.";
    }

    if (!validation.valid || confirmErr) {
      setFieldErrors(validation.errors);
      setConfirmPasswordError(confirmErr);
      setError("Corrija os campos destacados abaixo para criar sua conta.");
      return;
    }

    setFieldErrors({});
    setConfirmPasswordError("");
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
          address,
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
                    Subdomínio:{" "}
                    <strong className="text-amber-300">
                      {slug}.{rootDomain}
                    </strong>{" "}
                    <span className="text-zinc-500">(ou /b/{slug})</span>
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
                    placeholder="Mínimo 8 caracteres"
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
                  { ok: pwdChecks.minLength, label: "Mínimo de 8 caracteres" },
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

            <div className="grid gap-4 sm:grid-cols-2">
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
                  className={`w-full rounded-xl border bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500 ${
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

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                  Endereço (Opcional)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    clearFieldError("address");
                  }}
                  placeholder="Rua, nº, Bairro"
                  className={`w-full rounded-xl border bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500 ${
                    fieldErrors.address ? "border-red-500/70" : "border-zinc-800"
                  }`}
                />
                {fieldErrors.address && (
                  <p className="mt-1.5 text-xs text-red-400">
                    {fieldErrors.address}
                  </p>
                )}
              </div>
            </div>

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
