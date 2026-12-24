"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

interface SupportMsg {
  id: string;
  senderRole: string;
  senderName: string;
  body: string;
  createdAt: string;
}

interface SuperOverview {
  metrics: {
    totalBarbershops: number;
    totalTrial: number;
    totalActive: number;
    totalGrace: number;
    totalBlocked: number;
    estimatedMrrCents: number;
    openTickets: number;
  };
  barbershops: Array<{
    id: string;
    name: string;
    slug: string;
    publicUrl: string;
    active: boolean;
    whatsappProvider: string;
    createdAt: string;
    owner: { id: string; name: string; email: string } | null;
    counts: { barbers: number; services: number; appointments: number };
    subscription: {
      status: string;
      nextDueDate: string;
      trialDaysRemaining: number;
      amountCents: number;
    } | null;
  }>;
  tickets: Array<{
    id: string;
    subject: string;
    message: string;
    status: string;
    createdAt: string;
    barbershop: { id: string; name: string; slug: string };
    messages?: SupportMsg[];
  }>;
}

function formatBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export default function SuperAdminPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [challengeRequired, setChallengeRequired] = useState(false);
  const [challengeNums, setChallengeNums] = useState<[number, number]>([3, 4]);
  const [challengeAnswer, setChallengeAnswer] = useState("");

  const [data, setData] = useState<SuperOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"barbershops" | "tickets" | "settings">("barbershops");

  const [supportWhatsapp, setSupportWhatsapp] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sendingTicketId, setSendingTicketId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/super-admin/overview");
      if (res.ok) {
        setData(await res.json());
        setIsSuperAdmin(true);
        const settingsRes = await fetch("/api/super-admin/settings");
        if (settingsRes.ok) {
          const s = await settingsRes.json();
          setSupportWhatsapp(s.supportWhatsapp || "");
          setSupportEmail(s.supportEmail || "");
        }
      } else {
        setIsSuperAdmin(false);
      }
    } finally {
      setLoading(false);
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    document.title = "Super Admin — Corte Agendado";
    loadOverview();
  }, [loadOverview]);

  function notify(type: "ok" | "err", text: string) {
    setActionMsg({ type, text });
    setTimeout(() => setActionMsg(null), 4000);
  }

  function refreshChallenge() {
    const a = Math.floor(Math.random() * 8) + 2;
    const b = Math.floor(Math.random() * 8) + 2;
    setChallengeNums([a, b]);
    setChallengeAnswer("");
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    if (challengeRequired) {
      if (Number(challengeAnswer.trim()) !== challengeNums[0] + challengeNums[1]) {
        setLoginError("Resposta da verificação humana incorreta. Tente novamente.");
        refreshChallenge();
        return;
      }
    }
    setLoginLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.requiresChallenge) {
          setChallengeRequired(true);
          refreshChallenge();
        }
        setLoginError(json.error || "Credenciais inválidas.");
        return;
      }
      if (json.user?.role !== "SUPER_ADMIN") {
        setLoginError("Esta conta não tem permissão de Super Admin.");
        return;
      }
      setChallengeRequired(false);
      setChallengeAnswer("");
      await loadOverview();
    } finally {
      setLoginLoading(false);
    }
  }

  async function saveSupportSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/super-admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supportWhatsapp,
          supportEmail,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setSupportWhatsapp(json.supportWhatsapp || "");
        setSupportEmail(json.supportEmail || "");
        notify("ok", "Canais de suporte atualizados com sucesso!");
      } else {
        notify("err", json.error || "Erro ao salvar canais de suporte.");
      }
    } catch {
      notify("err", "Erro de conexão ao salvar canais de suporte.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setIsSuperAdmin(false);
    setData(null);
  }

  async function toggleActive(id: string, active: boolean) {
    const res = await fetch(`/api/super-admin/barbershops/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !active }),
    });
    if (res.ok) {
      notify("ok", active ? "Barbearia desativada." : "Barbearia ativada.");
      await loadOverview();
    } else {
      notify("err", "Erro ao alterar status da barbearia.");
    }
  }

  async function extendDays(id: string, extendDays: number) {
    const res = await fetch(`/api/super-admin/barbershops/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ extendDays }),
    });
    if (res.ok) {
      notify("ok", `+${extendDays} dias adicionados com sucesso.`);
      await loadOverview();
    } else {
      notify("err", "Erro ao estender prazo.");
    }
  }

  async function confirmDeleteBarbershop(id: string, name: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/super-admin/barbershops/${id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setConfirmDeleteId(null);
        notify("ok", `Barbearia "${name}" excluída permanentemente.`);
        await loadOverview();
      } else {
        notify("err", json.error || "Não foi possível excluir a barbearia.");
      }
    } catch {
      notify("err", "Erro de conexão ao excluir barbearia.");
    } finally {
      setDeletingId(null);
    }
  }

  async function toggleTicket(id: string, currentStatus: string) {
    const res = await fetch(`/api/super-admin/tickets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: currentStatus === "OPEN" ? "RESOLVED" : "OPEN",
      }),
    });
    if (res.ok) {
      await loadOverview();
    }
  }

  async function sendTicketReply(ticketId: string) {
    const text = (replyDrafts[ticketId] || "").trim();
    if (!text || sendingTicketId) return;

    setSendingTicketId(ticketId);
    try {
      const res = await fetch(`/api/super-admin/tickets/${ticketId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setReplyDrafts((prev) => ({ ...prev, [ticketId]: "" }));
        notify("ok", "Resposta enviada no chat de suporte.");
        await loadOverview();
      } else {
        notify("err", json.error || "Não foi possível enviar a mensagem.");
      }
    } catch {
      notify("err", "Erro de conexão ao enviar mensagem.");
    } finally {
      setSendingTicketId(null);
    }
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-400">
        Verificando acesso...
      </div>
    );
  }

  if (!isSuperAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 text-zinc-100">
        <div className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-zinc-900/70 p-7">
          <div className="mb-3 flex justify-end">
            <ThemeToggle />
          </div>
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Super Admin</h1>
              <p className="text-xs text-zinc-400">Gestão da Plataforma SaaS</p>
            </div>
          </div>

          {loginError && (
            <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="super-email"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400"
              >
                E-mail do Super Admin
              </label>
              <input
                id="super-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full min-h-[48px] rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label
                htmlFor="super-password"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-400"
              >
                Senha
              </label>
              <div className="relative">
                <input
                  id="super-password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Sua senha"
                  className="w-full min-h-[48px] rounded-lg border border-zinc-800 bg-zinc-950 pl-4 pr-12 py-3 text-base text-white caret-[#F59E0B] outline-none focus:border-amber-500"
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
            </div>
            {challengeRequired && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-2">
                <label
                  htmlFor="super-challenge"
                  className="block text-xs font-semibold text-amber-300"
                >
                  Verificação de segurança: quanto é {challengeNums[0]} + {challengeNums[1]}?
                </label>
                <input
                  id="super-challenge"
                  type="number"
                  required
                  value={challengeAnswer}
                  onChange={(e) => setChallengeAnswer(e.target.value)}
                  placeholder="Digite o resultado"
                  className="w-full min-h-[44px] rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={loginLoading}
              className="w-full min-h-[48px] rounded-lg bg-[#D97706] py-3 text-sm font-bold text-[#1A1308] transition hover:bg-[#F59E0B] disabled:opacity-60"
            >
              {loginLoading ? "Entrando..." : "Entrar no Super Admin"}
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link href="/" className="text-xs text-zinc-400 hover:text-white">
              Voltar para a página inicial
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const filtered = (data?.barbershops || []).filter((b) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      b.name.toLowerCase().includes(q) ||
      b.slug.toLowerCase().includes(q) ||
      (b.owner?.email || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-950/90 px-4 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-amber-400" />
            <div>
              <h1 className="text-base font-bold text-white">
                Painel Super Admin
              </h1>
              <p className="text-xs text-zinc-400">Corte Agendado SaaS</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              onClick={loadOverview}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Atualizar
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {actionMsg && (
          <div
            className={`mb-4 rounded-xl border px-4 py-3 text-sm ${
              actionMsg.type === "ok"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                : "border-red-500/40 bg-red-500/10 text-red-200"
            }`}
          >
            {actionMsg.text}
          </div>
        )}

        {/* Metrics */}
        {data && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "Barbearias", value: data.metrics.totalBarbershops },
              { label: "Em Teste (14d)", value: data.metrics.totalTrial },
              { label: "Ativas (Pagas)", value: data.metrics.totalActive },
              { label: "Bloqueadas", value: data.metrics.totalBlocked },
              {
                label: "Receita Mensal",
                value: formatBRL(data.metrics.estimatedMrrCents),
              },
              { label: "Chamados Abertos", value: data.metrics.openTickets },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-4"
              >
                <p className="text-xs text-[var(--md-on-surface-variant)]">{m.label}</p>
                <p className="mt-1 text-xl font-bold text-[var(--md-on-surface)]">{m.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div className="mt-6 flex items-center gap-2 border-b border-zinc-800 pb-3">
          <button
            onClick={() => setTab("barbershops")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
              tab === "barbershops"
                ? "bg-amber-500 text-zinc-950"
                : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
            }`}
          >
            <Building2 className="h-4 w-4" />
            Barbearias ({data?.barbershops.length || 0})
          </button>
          <button
            onClick={() => setTab("tickets")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
              tab === "tickets"
                ? "bg-amber-500 text-zinc-950"
                : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            Chamados de Suporte ({data?.metrics.openTickets || 0})
          </button>
          <button
            onClick={() => setTab("settings")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
              tab === "settings"
                ? "bg-amber-500 text-zinc-950"
                : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
            }`}
          >
            <Settings className="h-4 w-4" />
            Canais de Suporte
          </button>
        </div>

        {tab === "barbershops" && (
          <div className="mt-5 space-y-4">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, subdomínio ou e-mail..."
              className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            />

            <div className="space-y-3">
              {filtered.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-white">{b.name}</h3>
                      <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-xs text-amber-300">
                        {b.slug}
                      </span>
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                          b.subscription?.status === "ACTIVE"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : b.subscription?.status === "TRIAL"
                            ? "bg-sky-500/15 text-sky-300"
                            : b.subscription?.status === "GRACE_PERIOD"
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-red-500/15 text-red-300"
                        }`}
                      >
                        {b.subscription?.status === "ACTIVE"
                          ? "Ativa"
                          : b.subscription?.status === "TRIAL"
                          ? "Teste Grátis"
                          : b.subscription?.status === "GRACE_PERIOD"
                          ? "Carência"
                          : b.subscription?.status === "BLOCKED"
                          ? "Bloqueada"
                          : "Sem Plano"}
                      </span>
                      {!b.active && (
                        <span className="rounded-md bg-red-500/20 px-2.5 py-0.5 text-xs font-semibold text-red-300">
                          Desativada
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">
                      Dono: {b.owner?.name || "-"} ({b.owner?.email || "-"}) •
                      Vencimento: {b.subscription?.nextDueDate || "-"} •
                      WhatsApp: {b.whatsappProvider}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {b.counts.barbers} barbeiros • {b.counts.services} serviços
                      • {b.counts.appointments} agendamentos
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={b.publicUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                    >
                      Abrir Página
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      onClick={() => extendDays(b.id, 14)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      +14 dias
                    </button>
                    <button
                      onClick={() => toggleActive(b.id, b.active)}
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium ${
                        b.active
                          ? "border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                          : "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                      }`}
                    >
                      {b.active ? (
                        <>
                          <XCircle className="h-3.5 w-3.5" /> Desativar
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Ativar
                        </>
                      )}
                    </button>

                    {confirmDeleteId === b.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => confirmDeleteBarbershop(b.id, b.name)}
                          disabled={deletingId === b.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60"
                        >
                          {deletingId === b.id ? "Excluindo..." : "Confirmar"}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(b.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20"
                        title="Excluir barbearia permanentemente"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Excluir
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "tickets" && (
          <div className="mt-5 space-y-4">
            {(data?.tickets || []).length === 0 && (
              <p className="text-sm text-zinc-500">Nenhum chamado aberto.</p>
            )}
            {(data?.tickets || []).map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-4"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-amber-300">
                        {t.barbershop.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          t.status === "OPEN"
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-emerald-500/15 text-emerald-300"
                        }`}
                      >
                        {t.status === "OPEN" ? "ABERTO" : "RESOLVIDO"}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {new Date(t.createdAt).toLocaleString("pt-BR")}
                      </span>
                    </div>
                    <h4 className="mt-1.5 font-semibold text-white">
                      {t.subject}
                    </h4>
                  </div>
                  <button
                    onClick={() => toggleTicket(t.id, t.status)}
                    className="shrink-0 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                  >
                    {t.status === "OPEN" ? "Marcar Resolvido" : "Reabrir"}
                  </button>
                </div>

                {/* Chat history */}
                <div className="space-y-2 rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3 max-h-72 overflow-y-auto">
                  {/* Mensagem inicial da barbearia */}
                  <div className="flex justify-start">
                    <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-zinc-800/90 px-3.5 py-2 text-xs text-zinc-200">
                      <p className="mb-0.5 text-[10px] font-semibold text-amber-300">
                        {t.barbershop.name}
                      </p>
                      <p className="whitespace-pre-wrap">{t.message}</p>
                    </div>
                  </div>

                  {(t.messages || []).map((m) => {
                    const isSuper = m.senderRole === "SUPER_ADMIN";
                    return (
                      <div
                        key={m.id}
                        className={`flex ${
                          isSuper ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs ${
                            isSuper
                              ? "rounded-tr-sm bg-amber-500/20 border border-amber-500/30 text-amber-50"
                              : "rounded-tl-sm bg-zinc-800/90 text-zinc-200"
                          }`}
                        >
                          <p
                            className={`mb-0.5 text-[10px] font-semibold ${
                              isSuper ? "text-amber-300" : "text-sky-300"
                            }`}
                          >
                            {isSuper ? "Você (Suporte)" : m.senderName}
                          </p>
                          <p className="whitespace-pre-wrap">{m.body}</p>
                          <p className="mt-1 text-right text-[10px] text-zinc-400">
                            {new Date(m.createdAt).toLocaleTimeString("pt-BR", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Reply form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendTicketReply(t.id);
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={replyDrafts[t.id] || ""}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({
                        ...prev,
                        [t.id]: e.target.value,
                      }))
                    }
                    placeholder="Escreva uma resposta para a barbearia..."
                    className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
                  />
                  <button
                    type="submit"
                    disabled={
                      !(replyDrafts[t.id] || "").trim() ||
                      sendingTicketId === t.id
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {sendingTicketId === t.id ? "Enviando..." : "Enviar"}
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}

        {tab === "settings" && (
          <div className="mt-5 max-w-2xl">
            <form
              onSubmit={saveSupportSettings}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-5"
            >
              <div>
                <h2 className="text-lg font-bold text-white">
                  Canais de Suporte da Plataforma
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Defina ou altere quando desejar os canais exibidos na aba{" "}
                  <strong className="text-zinc-200">Suporte</strong> de todas as barbearias.
                  Deixe o WhatsApp em branco para exibir apenas e-mail e chamado interno.
                </p>
              </div>

              <div>
                <label
                  htmlFor="platform-support-whatsapp"
                  className="block text-xs uppercase tracking-wider font-semibold text-zinc-400 mb-1.5"
                >
                  WhatsApp de Suporte (com DDI e DDD — opcional)
                </label>
                <input
                  id="platform-support-whatsapp"
                  type="tel"
                  value={supportWhatsapp}
                  onChange={(e) => setSupportWhatsapp(e.target.value)}
                  placeholder="Ex: 5511988887777 (ou deixe vazio para ocultar)"
                  className="w-full min-h-[48px] rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500"
                />
                <p className="text-xs text-zinc-500 mt-1">
                  Informe apenas números com código do país (55) + DDD + número.
                </p>
              </div>

              <div>
                <label
                  htmlFor="platform-support-email"
                  className="block text-xs uppercase tracking-wider font-semibold text-zinc-400 mb-1.5"
                >
                  E-mail de Suporte
                </label>
                <input
                  id="platform-support-email"
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  placeholder="Ex: suporte@corteagendado.shop"
                  className="w-full min-h-[48px] rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-zinc-950 hover:bg-amber-400 transition disabled:opacity-50"
              >
                {savingSettings ? "Salvando..." : "Salvar Canais de Suporte"}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
