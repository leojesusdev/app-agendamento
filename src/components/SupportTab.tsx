"use client";

import { useEffect, useState } from "react";
import {
  MessageCircle,
  Mail,
  Clock,
  Send,
  Copy,
  Check,
  Headphones,
  ExternalLink,
} from "lucide-react";

interface SupportInfo {
  whatsapp: string;
  email: string;
  isOnline: boolean;
  hours: Array<{ days: string; time: string }>;
}

interface SupportMessageItem {
  id: string;
  senderRole: string;
  senderName: string;
  body: string;
  createdAt: string;
}

interface Ticket {
  id: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
  messages?: SupportMessageItem[];
}

function formatPhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  const local =
    digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  return raw;
}

export default function SupportTab() {
  const [support, setSupport] = useState<SupportInfo | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<string | null>(null);

  async function loadSupport() {
    const res = await fetch("/api/admin/support");
    if (res.ok) {
      const data = await res.json();
      setSupport(data.support);
      setTickets(data.tickets || []);
    }
  }

  useEffect(() => {
    loadSupport();
  }, []);

  async function handleSubmitTicket(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, message }),
      });
      if (res.ok) {
        setSubject("");
        setMessage("");
        setFeedback(
          "Chamado enviado com sucesso! Nossa equipe responderá aqui mesmo no chat."
        );
        await loadSupport();
      }
    } finally {
      setSending(false);
    }
  }

  async function handleSendReply(ticketId: string) {
    const text = (replyDrafts[ticketId] || "").trim();
    if (!text || sendingReplyId) return;

    setSendingReplyId(ticketId);
    try {
      const res = await fetch(`/api/admin/support/${ticketId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      if (res.ok) {
        setReplyDrafts((prev) => ({ ...prev, [ticketId]: "" }));
        await loadSupport();
      }
    } finally {
      setSendingReplyId(null);
    }
  }

  function copyEmail(email: string) {
    navigator.clipboard.writeText(email);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  }

  if (!support) {
    return (
      <div className="py-16 flex justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#D97706] border-t-transparent animate-spin" />
      </div>
    );
  }

  const hasWhatsapp = Boolean(support.whatsapp && support.whatsapp.trim());
  const waUrl = hasWhatsapp
    ? `https://wa.me/${support.whatsapp}?text=${encodeURIComponent(
        "Olá! Preciso de suporte na plataforma Corte Agendado."
      )}`
    : "";

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#D97706]/15 border border-[#D97706]/40 flex items-center justify-center shrink-0">
            <Headphones className="w-6 h-6 text-[#D97706]" />
          </div>
          <div>
            <h2 className="font-serif text-xl font-bold">Central de Suporte</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Fale com nossa equipe para dúvidas sobre o app, WhatsApp ou assinatura.
            </p>
          </div>
        </div>

        <span
          className={`self-start sm:self-center inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border ${
            support.isOnline
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
              : "bg-zinc-800 border-zinc-700 text-zinc-300"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              support.isOnline ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"
            }`}
          />
          {support.isOnline
            ? "Suporte Online agora"
            : "Fora do horário de atendimento"}
        </span>
      </div>

      {/* Contact Cards + Schedule */}
      <div
        className={`grid grid-cols-1 gap-4 ${
          hasWhatsapp ? "md:grid-cols-3" : "md:grid-cols-2"
        }`}
      >
        {/* WhatsApp (exibido somente quando um número real estiver configurado) */}
        {hasWhatsapp && (
          <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                <MessageCircle className="w-5 h-5 text-emerald-400" />
              </div>
              <h3 className="font-semibold text-base">WhatsApp do Suporte</h3>
              <p className="text-sm text-emerald-300 font-medium">
                {formatPhone(support.whatsapp)}
              </p>
              <p className="text-xs text-zinc-400">
                Atendimento direto e ágil pelo WhatsApp.
              </p>
            </div>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              Chamar no WhatsApp
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {/* Email */}
        <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-[#D97706]/15 border border-[#D97706]/30 flex items-center justify-center">
              <Mail className="w-5 h-5 text-[#D97706]" />
            </div>
            <h3 className="font-semibold text-base">E-mail de Suporte</h3>
            <p className="text-sm text-[#D97706] font-medium break-all">
              {support.email || "Atendimento via chamado interno abaixo"}
            </p>
            <p className="text-xs text-zinc-400">
              Ideal para envio de comprovantes ou dúvidas detalhadas.
            </p>
          </div>
          {support.email ? (
            <div className="flex gap-2">
              <a
                href={`mailto:${support.email}`}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold text-center transition"
              >
                Enviar E-mail
              </a>
              <button
                type="button"
                onClick={() => copyEmail(support.email)}
                className="px-3 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs flex items-center gap-1"
              >
                {copiedEmail ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          ) : null}
        </div>

        {/* Hours */}
        <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center">
            <Clock className="w-5 h-5 text-[#D97706]" />
          </div>
          <h3 className="font-semibold text-base">Horário de Atendimento</h3>
          <div className="space-y-2 text-xs pt-1">
            {support.hours.map((h) => (
              <div
                key={h.days}
                className="flex items-center justify-between py-1.5 border-b border-zinc-800 last:border-0"
              >
                <span className="text-zinc-300">{h.days}</span>
                <span
                  className={
                    h.time === "Fechado"
                      ? "text-zinc-500 font-medium"
                      : "text-[#D97706] font-semibold"
                  }
                >
                  {h.time}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Internal Ticket Form + Interactive Chat History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSubmitTicket}
          className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5 space-y-3.5 h-fit"
        >
          <h3 className="font-serif text-lg font-bold">
            Abrir Chamado pelo App
          </h3>
          {feedback && (
            <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 text-xs">
              {feedback}
            </div>
          )}
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Assunto</label>
            <input
              type="text"
              required
              placeholder="Ex: Dúvida sobre pagamento ou WhatsApp"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Mensagem</label>
            <textarea
              rows={4}
              required
              placeholder="Descreva como podemos ajudar..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="w-full py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition"
          >
            <Send className="w-4 h-4" />
            {sending ? "Enviando..." : "Enviar Chamado"}
          </button>
        </form>

        <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5 space-y-3">
          <h3 className="font-serif text-lg font-bold">Chamados &amp; Chat</h3>
          {tickets.length === 0 ? (
            <p className="text-xs text-zinc-400 py-6 text-center">
              Nenhum chamado aberto ainda.
            </p>
          ) : (
            <div className="space-y-4 max-h-[520px] overflow-y-auto pr-1">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="p-3.5 rounded-xl bg-[#121212] border border-zinc-800 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-zinc-200">
                      {t.subject}
                    </p>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                        t.status === "OPEN"
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-emerald-500/15 text-emerald-300"
                      }`}
                    >
                      {t.status === "OPEN" ? "Aberto" : "Resolvido"}
                    </span>
                  </div>

                  {/* Conversa do chamado */}
                  <div className="space-y-2">
                    <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-2.5 text-xs text-zinc-300">
                      <p className="text-[10px] text-zinc-400 font-semibold mb-0.5">
                        Você • {new Date(t.createdAt).toLocaleString("pt-BR")}
                      </p>
                      <p className="whitespace-pre-wrap">{t.message}</p>
                    </div>

                    {(t.messages || []).map((m) => {
                      const isSupport = m.senderRole === "SUPER_ADMIN";
                      return (
                        <div
                          key={m.id}
                          className={`rounded-xl p-2.5 text-xs ${
                            isSupport
                              ? "bg-emerald-950/50 border border-emerald-500/30 text-emerald-100"
                              : "bg-zinc-900 border border-zinc-800 text-zinc-300"
                          }`}
                        >
                          <p
                            className={`text-[10px] font-semibold mb-0.5 ${
                              isSupport ? "text-emerald-300" : "text-zinc-400"
                            }`}
                          >
                            {isSupport ? "Suporte Corte Agendado" : "Você"} •{" "}
                            {new Date(m.createdAt).toLocaleTimeString("pt-BR", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                          <p className="whitespace-pre-wrap">{m.body}</p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Responder no chat */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendReply(t.id);
                    }}
                    className="flex items-center gap-2 pt-1"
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
                      placeholder="Responder no chamado..."
                      className="flex-1 px-3 py-2 rounded-lg bg-[#18181B] border border-zinc-700 text-xs text-zinc-100 focus:outline-none focus:border-[#D97706]"
                    />
                    <button
                      type="submit"
                      disabled={
                        !(replyDrafts[t.id] || "").trim() ||
                        sendingReplyId === t.id
                      }
                      className="px-3 py-2 rounded-lg bg-[#D97706] hover:bg-[#B45309] disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1 transition"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Enviar
                    </button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
