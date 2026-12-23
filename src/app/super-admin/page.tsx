"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";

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
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const [data, setData] = useState<SuperOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"barbershops" | "tickets">("barbershops");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/super-admin/overview");
      if (res.ok) {
        setData(await res.json());
        setIsSuperAdmin(true);
      } else {
        setIsSuperAdmin(false);
      }
    } finally {
      setLoading(false);
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLoginError(json.error || "Credenciais inválidas.");
        return;
      }
      if (json.user?.role !== "SUPER_ADMIN") {
        setLoginError("Esta conta não tem permissão de Super Admin.");
        return;
      }
      await loadOverview();
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setIsSuperAdmin(false);
    setData(null);
  }

  async function toggleActive(id: string, active: boolean) {
    await fetch(`/api/super-admin/barbershops/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !active }),
    });
    await loadOverview();
  }

  async function extendDays(id: string, extendDays: number) {
    await fetch(`/api/super-admin/barbershops/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ extendDays }),
    });
    await loadOverview();
  }

  async function deleteBarbershop(id: string, name: string) {
    if (
      !window.confirm(
        `Tem certeza que deseja EXCLUIR permanentemente a barbearia "${name}" e todos os seus dados?`
      )
    ) {
      return;
    }
    await fetch(`/api/super-admin/barbershops/${id}`, {
      method: "DELETE",
    });
    await loadOverview();
  }

  async function toggleTicket(id: string, currentStatus: string) {
    await fetch(`/api/super-admin/tickets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: currentStatus === "OPEN" ? "RESOLVED" : "OPEN",
      }),
    });
    await loadOverview();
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
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="E-mail do Super Admin"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Senha"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              disabled={loginLoading}
              className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-60"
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
              <p className="text-xs text-zinc-400">AgendaBarber SaaS</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadOverview}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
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
        {/* Metrics */}
        {data && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "Barbearias", value: data.metrics.totalBarbershops },
              { label: "Em Trial (14d)", value: data.metrics.totalTrial },
              { label: "Ativas (Pagas)", value: data.metrics.totalActive },
              { label: "Bloqueadas", value: data.metrics.totalBlocked },
              {
                label: "MRR Estimado",
                value: formatBRL(data.metrics.estimatedMrrCents),
              },
              { label: "Chamados Abertos", value: data.metrics.openTickets },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4"
              >
                <p className="text-xs text-zinc-400">{m.label}</p>
                <p className="mt-1 text-xl font-bold text-white">{m.value}</p>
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
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          b.subscription?.status === "ACTIVE"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : b.subscription?.status === "TRIAL"
                            ? "bg-sky-500/15 text-sky-300"
                            : b.subscription?.status === "GRACE_PERIOD"
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-red-500/15 text-red-300"
                        }`}
                      >
                        {b.subscription?.status || "SEM PLANO"}
                      </span>
                      {!b.active && (
                        <span className="rounded-full bg-red-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-red-300">
                          DESATIVADA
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
                          ? "border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20"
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
                    <button
                      onClick={() => deleteBarbershop(b.id, b.name)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
                      title="Excluir barbearia permanentemente"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Excluir
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "tickets" && (
          <div className="mt-5 space-y-3">
            {(data?.tickets || []).length === 0 && (
              <p className="text-sm text-zinc-500">Nenhum chamado aberto.</p>
            )}
            {(data?.tickets || []).map((t) => (
              <div
                key={t.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-amber-300">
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
                  </div>
                  <h4 className="mt-1 font-semibold text-white">{t.subject}</h4>
                  <p className="mt-0.5 text-sm text-zinc-400">{t.message}</p>
                </div>
                <button
                  onClick={() => toggleTicket(t.id, t.status)}
                  className="shrink-0 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  {t.status === "OPEN" ? "Marcar Resolvido" : "Reabrir"}
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
