"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { Flame, Lock, CheckCircle2, XCircle, ArrowLeft, Eye, EyeOff } from "lucide-react";
import { validatePassword } from "@/lib/validation";
import ThemeToggle from "@/components/ThemeToggle";

export default function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [checking, setChecking] = useState(true);
  const [valid, setValid] = useState(false);
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    async function validate() {
      try {
        const res = await fetch(
          `/api/admin/reset-password/${encodeURIComponent(token)}`
        );
        const data = await res.json();
        if (res.ok && data.valid) {
          setValid(true);
          setEmail(data.email || "");
        } else {
          setError(data.error || "Link inválido ou expirado.");
        }
      } catch {
        setError("Erro ao validar link de recuperação.");
      } finally {
        setChecking(false);
      }
    }
    validate();
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const pwdErr = validatePassword(newPassword);
    if (pwdErr) {
      setError(pwdErr);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("A confirmação da senha não confere.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/admin/reset-password/${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newPassword }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível redefinir a senha.");
        return;
      }
      setDone(true);
    } catch {
      setError("Erro de conexão.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#121212] text-[#F4F4F5] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-[#27272A] border border-zinc-800 rounded-2xl p-7 shadow-2xl">
        <div className="flex justify-end mb-2">
          <ThemeToggle />
        </div>
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#D97706] to-[#92400E] flex items-center justify-center mb-3 shadow-lg shadow-[#D97706]/25">
            <Flame className="w-7 h-7 text-white" />
          </div>
          <h1 className="font-serif text-2xl font-bold">Redefinir Senha</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Painel Administrativo — Corte Agendado
          </p>
        </div>

        {checking ? (
          <div className="py-10 flex justify-center">
            <div className="w-8 h-8 rounded-full border-2 border-[#D97706] border-t-transparent animate-spin" />
          </div>
        ) : done ? (
          <div className="text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
            <p className="text-sm text-emerald-200 font-medium">
              Senha redefinida com sucesso!
            </p>
            <Link
              href="/admin"
              className="w-full py-3 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition"
            >
              Ir para o Login
            </Link>
          </div>
        ) : !valid ? (
          <div className="text-center space-y-4">
            <XCircle className="w-12 h-12 text-red-400 mx-auto" />
            <p className="text-sm text-red-200">
              {error || "Este link de recuperação é inválido ou expirou."}
            </p>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs text-[#D97706] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar ao login para solicitar novo link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {email && (
              <p className="text-xs text-zinc-400 text-center">
                Conta: <strong className="text-zinc-200">{email}</strong>
              </p>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs text-zinc-300 font-medium mb-1">
                Nova Senha (mín. 12 caracteres)
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? "text" : "password"}
                  required
                  minLength={12}
                  placeholder="••••••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full min-h-[48px] pl-3.5 pr-12 py-2.5 rounded-xl bg-[#121212] text-[#F5F2ED] caret-[#F59E0B] border border-zinc-700 focus:border-[#F59E0B] text-base"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={showNewPassword ? "Ocultar nova senha" : "Mostrar nova senha"}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-amber-400 transition"
                >
                  {showNewPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-300 font-medium mb-1">
                Confirmar Nova Senha
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  minLength={12}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full min-h-[48px] pl-3.5 pr-12 py-2.5 rounded-xl bg-[#121212] text-[#F5F2ED] caret-[#F59E0B] border border-zinc-700 focus:border-[#F59E0B] text-base"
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
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
            >
              <Lock className="w-4 h-4" />
              {submitting ? "Salvando..." : "Salvar Nova Senha"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
