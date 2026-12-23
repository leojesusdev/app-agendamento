"use client";

import { useEffect, useState } from "react";
import {
  CreditCard,
  QrCode,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Copy,
  Check,
  ShieldCheck,
  RefreshCw,
  FlaskConical,
  Clock,
} from "lucide-react";

export interface SubscriptionInfo {
  id: string;
  planName: string;
  amountCents: number;
  graceDays: number;
  trialEndsAt?: string | null;
  trialDaysRemaining?: number;
  nextDueDate: string;
  lastPaidAt: string | null;
  status: "TRIAL" | "ACTIVE" | "GRACE_PERIOD" | "BLOCKED";
  daysOverdue: number;
  daysUntilDue: number;
  graceDaysRemaining: number;
  blockDate: string;
  isBlocked: boolean;
}

interface PaymentRecord {
  id: string;
  amountCents: number;
  method: "PIX" | "CREDIT_CARD" | "DEBIT_CARD";
  status: "PENDING" | "APPROVED" | "REJECTED";
  provider: string;
  externalId: string | null;
  pixQrCode: string | null;
  pixQrBase64: string | null;
  cardLastFour: string | null;
  paidAt: string | null;
  createdAt: string;
}

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatDateBR(dateStr: string) {
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}

const METHOD_LABEL: Record<string, string> = {
  PIX: "Pix",
  CREDIT_CARD: "Cartão de Crédito",
  DEBIT_CARD: "Cartão de Débito",
};

export default function SubscriptionTab({
  onStatusChange,
}: {
  onStatusChange?: (sub: SubscriptionInfo) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [provider, setProvider] = useState<"simulator" | "mercadopago">("simulator");

  const [method, setMethod] = useState<"PIX" | "CREDIT_CARD" | "DEBIT_CARD">("PIX");
  const [payerName, setPayerName] = useState("");
  const [payerEmail, setPayerEmail] = useState("");
  const [payerCpf, setPayerCpf] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [activePix, setActivePix] = useState<PaymentRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function loadSubscription() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/subscription");
      if (res.ok) {
        const data = await res.json();
        setSubscription(data.subscription);
        setPayments(data.payments || []);
        setProvider(data.provider || "simulator");
        if (onStatusChange && data.subscription) {
          onStatusChange(data.subscription);
        }
        const pendingPix = (data.payments || []).find(
          (p: PaymentRecord) => p.method === "PIX" && p.status === "PENDING" && p.pixQrCode
        );
        if (pendingPix) setActivePix(pendingPix);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSubscription();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/subscription/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method,
          payerName: payerName || undefined,
          payerEmail: payerEmail || undefined,
          payerCpf: payerCpf || undefined,
          cardNumber: method !== "PIX" ? cardNumber : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Falha ao processar pagamento." });
        return;
      }

      if (data.approved) {
        setActivePix(null);
        setCardNumber("");
        setCardExpiry("");
        setCardCvv("");
        setFeedback({
          type: "ok",
          text: "Pagamento aprovado! Sua assinatura foi renovada por +30 dias e o painel está liberado.",
        });
      } else if (data.payment?.pixQrCode) {
        setActivePix(data.payment);
        setFeedback({
          type: "ok",
          text: "Código Pix gerado! Realize o pagamento para liberar automaticamente.",
        });
      }

      await loadSubscription();
    } catch {
      setFeedback({ type: "err", text: "Erro de conexão ao processar pagamento." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSimulateApprovePix(paymentId: string) {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/subscription/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve_payment", paymentId }),
      });
      if (res.ok) {
        setActivePix(null);
        setFeedback({
          type: "ok",
          text: "Pix confirmado! Assinatura renovada por +30 dias e painel desbloqueado.",
        });
        await loadSubscription();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSimulateState(state: "ACTIVE" | "GRACE_PERIOD" | "BLOCKED") {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/subscription/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_state", state }),
      });
      if (res.ok) {
        await loadSubscription();
      }
    } finally {
      setSubmitting(false);
    }
  }

  function copyPixCode(code: string) {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  if (loading && !subscription) {
    return (
      <div className="py-16 flex justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#D97706] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!subscription) return null;

  const statusMeta = {
    TRIAL: {
      label: "Período de Teste Grátis (14 dias)",
      cls: "bg-sky-500/15 border-sky-500/40 text-sky-200",
      icon: Clock,
      desc: `Seu teste gratuito termina em ${formatDateBR(subscription.nextDueDate)} (${subscription.trialDaysRemaining ?? subscription.daysUntilDue} dia(s) restante(s)). Ative sua assinatura abaixo para continuar sem interrupções.`,
    },
    ACTIVE: {
      label: "Assinatura Ativa",
      cls: "bg-emerald-500/15 border-emerald-500/40 text-emerald-300",
      icon: CheckCircle2,
      desc: `Próximo vencimento em ${formatDateBR(subscription.nextDueDate)} (${subscription.daysUntilDue} dia(s) restante(s)).`,
    },
    GRACE_PERIOD: {
      label: "Período de Carência",
      cls: "bg-amber-500/15 border-[#D97706] text-amber-200",
      icon: AlertTriangle,
      desc: `Venceu em ${formatDateBR(subscription.nextDueDate)} (${subscription.daysOverdue} dia(s) em atraso). Você tem ${subscription.graceDaysRemaining} dia(s) de tolerância antes do bloqueio em ${formatDateBR(subscription.blockDate)}.`,
    },
    BLOCKED: {
      label: "Painel Bloqueado",
      cls: "bg-red-500/15 border-red-500/50 text-red-200",
      icon: Lock,
      desc: `Assinatura vencida há ${subscription.daysOverdue} dias (prazo de ${subscription.graceDays} dias expirado). Realize o pagamento abaixo para desbloquear o painel imediatamente.`,
    },
  }[subscription.status];

  const StatusIcon = statusMeta.icon;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Status Header Card */}
      <div className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${statusMeta.cls}`}>
        <div className="flex items-start gap-3.5">
          <StatusIcon className="w-7 h-7 shrink-0 mt-0.5" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-serif text-xl font-bold text-[#F4F4F5]">
                {statusMeta.label}
              </h2>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-black/30 font-semibold">
                {formatPrice(subscription.amountCents)} / mês
              </span>
            </div>
            <p className="text-xs sm:text-sm mt-1 opacity-90">{statusMeta.desc}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadSubscription}
          className="self-start sm:self-center px-3 py-2 rounded-xl bg-black/30 hover:bg-black/40 text-xs font-medium flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Atualizar Status
        </button>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-sm ${
            feedback.type === "ok"
              ? "bg-emerald-950/50 border-emerald-500/40 text-emerald-200"
              : "bg-red-950/50 border-red-500/40 text-red-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Checkout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Payment Form */}
        <div className="lg:col-span-2 bg-[#27272A] border border-zinc-800 rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="font-serif text-lg font-bold">
                Pagar Assinatura Mensal
              </h3>
              <p className="text-xs text-zinc-400">
                Processado com segurança via{" "}
                <strong className="text-sky-400">Mercado Pago</strong> • Liberação imediata
              </p>
            </div>
            <span className="text-lg font-bold text-[#D97706]">
              {formatPrice(subscription.amountCents)}
            </span>
          </div>

          {/* Method selector */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "PIX" as const, label: "Pix", icon: QrCode },
              { id: "CREDIT_CARD" as const, label: "Crédito", icon: CreditCard },
              { id: "DEBIT_CARD" as const, label: "Débito", icon: CreditCard },
            ].map((item) => {
              const Icon = item.icon;
              const selected = method === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMethod(item.id)}
                  className={`py-3 px-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition ${
                    selected
                      ? "bg-[#D97706]/20 border-[#D97706] text-[#F4F4F5]"
                      : "bg-[#121212] border-zinc-800 text-zinc-400 hover:border-zinc-600"
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#D97706]" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handlePay} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Nome Completo do Pagador
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nome do responsável"
                  value={payerName}
                  onChange={(e) => setPayerName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  E-mail para Recibo
                </label>
                <input
                  type="email"
                  required
                  placeholder="seu@email.com"
                  value={payerEmail}
                  onChange={(e) => setPayerEmail(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">CPF</label>
              <input
                type="text"
                required
                placeholder="000.000.000-00"
                value={payerCpf}
                onChange={(e) => setPayerCpf(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
              />
            </div>

            {method !== "PIX" && (
              <div className="space-y-3 p-4 rounded-xl bg-[#121212] border border-zinc-800">
                <p className="text-xs font-semibold text-[#D97706]">
                  Dados do {METHOD_LABEL[method]}
                </p>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Número do Cartão
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="0000 0000 0000 0000"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#18181B] border border-zinc-700 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">
                      Validade (MM/AA)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="12/29"
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181B] border border-zinc-700 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">
                      CVV
                    </label>
                    <input
                      type="password"
                      required
                      maxLength={4}
                      placeholder="123"
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181B] border border-zinc-700 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <ShieldCheck className="w-4 h-4" />
              {submitting
                ? "Processando..."
                : method === "PIX"
                ? `Gerar Pix de ${formatPrice(subscription.amountCents)}`
                : `Pagar ${formatPrice(subscription.amountCents)} (${METHOD_LABEL[method]})`}
            </button>
          </form>

          {/* Active Pix Box */}
          {activePix && activePix.pixQrCode && (
            <div className="p-4 rounded-xl bg-[#121212] border border-emerald-500/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                  <QrCode className="w-4 h-4" />
                  Pix Copia e Cola pronto para pagamento
                </span>
                <span className="text-xs text-zinc-400">
                  {formatPrice(activePix.amountCents)}
                </span>
              </div>

              {activePix.pixQrBase64 && (
                <div className="flex justify-center py-2">
                  <img
                    src={`data:image/png;base64,${activePix.pixQrBase64}`}
                    alt="QR Code Pix Mercado Pago"
                    className="w-44 h-44 rounded-xl bg-white p-2"
                  />
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={activePix.pixQrCode}
                  className="flex-1 px-3 py-2 rounded-lg bg-[#18181B] border border-zinc-700 text-[11px] text-zinc-300 font-mono"
                />
                <button
                  type="button"
                  onClick={() => copyPixCode(activePix.pixQrCode!)}
                  className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 flex items-center gap-1 shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copiado" : "Copiar"}
                </button>
              </div>

              {provider === "simulator" && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSimulateApprovePix(activePix.id)}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                >
                  Simular Confirmação do Pix (Modo Teste)
                </button>
              )}
            </div>
          )}
        </div>

        {/* Side Info + Simulator Controls */}
        <div className="space-y-4">
          <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5 space-y-3 text-sm">
            <h3 className="font-serif text-lg font-bold">Detalhes do Plano</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-400">Plano</span>
                <span className="font-medium">{subscription.planName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Valor mensal</span>
                <span className="font-bold text-[#D97706]">
                  {formatPrice(subscription.amountCents)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Vencimento</span>
                <span className="font-medium">
                  {formatDateBR(subscription.nextDueDate)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Tolerância após vencimento</span>
                <span className="font-medium">{subscription.graceDays} dias</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Gateway</span>
                <span className="font-medium text-sky-400">
                  {provider === "mercadopago" ? "Mercado Pago (Produção)" : "Mercado Pago (Simulador)"}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-zinc-400 pt-2 border-t border-zinc-800 leading-relaxed">
              Após a data de vencimento, você tem <strong>5 dias de prazo</strong> para
              regularizar. Após esse período, apenas as abas <strong>Assinatura</strong> e{" "}
              <strong>Suporte</strong> ficam liberadas até a confirmação do pagamento.
            </p>
          </div>

          {provider === "simulator" && (
            <div className="bg-[#1C1C1F] border border-zinc-800 rounded-2xl p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#D97706] flex items-center gap-1.5">
                <FlaskConical className="w-4 h-4" />
                Simulador de Estados (Ambiente Local)
              </p>
              <p className="text-[11px] text-zinc-400">
                Teste o comportamento do painel em cada estágio da assinatura:
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSimulateState("ACTIVE")}
                  className="py-2 px-3 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-emerald-300 text-xs font-medium text-left"
                >
                  1. Simular Assinatura Em Dia
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSimulateState("GRACE_PERIOD")}
                  className="py-2 px-3 rounded-lg bg-amber-600/15 hover:bg-amber-600/25 border border-[#D97706]/40 text-amber-200 text-xs font-medium text-left"
                >
                  2. Simular Carência (2 dias vencido)
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSimulateState("BLOCKED")}
                  className="py-2 px-3 rounded-lg bg-red-600/15 hover:bg-red-600/25 border border-red-500/40 text-red-300 text-xs font-medium text-left"
                >
                  3. Simular Bloqueado (+5 dias vencido)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Payment History */}
      <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5 space-y-3">
        <h3 className="font-serif text-lg font-bold flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#D97706]" />
          Histórico de Pagamentos
        </h3>
        {payments.length === 0 ? (
          <p className="text-xs text-zinc-400 py-4">
            Nenhum pagamento registrado ainda.
          </p>
        ) : (
          <div className="space-y-2">
            {payments.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl bg-[#121212] border border-zinc-800 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-zinc-200">
                    {METHOD_LABEL[p.method] || p.method}
                    {p.cardLastFour ? ` •••• ${p.cardLastFour}` : ""} —{" "}
                    <span className="text-[#D97706]">{formatPrice(p.amountCents)}</span>
                  </p>
                  <p className="text-zinc-500 mt-0.5">
                    {new Date(p.createdAt).toLocaleString("pt-BR")} • {p.provider}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full font-semibold ${
                    p.status === "APPROVED"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : p.status === "PENDING"
                      ? "bg-amber-500/15 text-amber-300"
                      : "bg-red-500/15 text-red-300"
                  }`}
                >
                  {p.status === "APPROVED"
                    ? "Aprovado"
                    : p.status === "PENDING"
                    ? "Pendente"
                    : "Recusado"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
