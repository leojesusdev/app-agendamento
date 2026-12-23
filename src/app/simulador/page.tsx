"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Send,
  Flame,
  ArrowLeft,
  Instagram,
  RefreshCw,
  ExternalLink,
  Smartphone,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

interface MessageItem {
  id: string;
  phone: string;
  direction: "INBOUND" | "OUTBOUND";
  body: string;
  provider: string;
  status: string;
  createdAt: string;
}

interface BarbershopInfo {
  id: string;
  name: string;
  slug: string;
}

function renderMessageWithLinks(text: string) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, i) => {
    if (/^https?:\/\//.test(part)) {
      let href = part;
      try {
        const u = new URL(part);
        if (
          typeof window !== "undefined" &&
          (u.hostname === "localhost" ||
            u.hostname === "127.0.0.1" ||
            u.origin === window.location.origin)
        ) {
          href = u.pathname + u.search;
        }
      } catch {
        // keep full url
      }
      return (
        <Link
          key={i}
          href={href}
          className="inline-flex items-center gap-1 text-emerald-300 underline underline-offset-2 font-semibold break-all hover:text-emerald-200"
        >
          {part}
          <ExternalLink className="w-3.5 h-3.5 inline shrink-0" />
        </Link>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function SimulatorContent() {
  const searchParams = useSearchParams();
  const initialPhone = searchParams.get("phone") || "11999998888";
  const slug = searchParams.get("slug") || "";

  const [phone, setPhone] = useState(initialPhone);
  const [inputText, setInputText] = useState("");
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [barbershop, setBarbershop] = useState<BarbershopInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  async function fetchMessages(targetPhone: string) {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ phone: targetPhone });
      if (slug) qs.set("slug", slug);
      const res = await fetch(`/api/whatsapp/simulator?${qs.toString()}`);
      const data = await res.json();
      setMessages(data.messages || []);
      if (data.barbershop) {
        setBarbershop(data.barbershop);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchMessages(phone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(text: string) {
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/whatsapp/simulator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, text, slug: slug || barbershop?.slug }),
      });
      const data = await res.json();
      if (data.messages) {
        setMessages(data.messages);
      }
      if (data.barbershop) {
        setBarbershop(data.barbershop);
      }
      setInputText("");
    } finally {
      setSending(false);
    }
  }

  const barbershopName = barbershop?.name || "Carregando barbearia...";
  const backHref = barbershop?.slug
    ? `/b/${barbershop.slug}`
    : slug
    ? `/b/${slug}`
    : "/";

  return (
    <div className="min-h-screen bg-[#121212] text-[#F4F4F5] flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-zinc-800 bg-[#18181B] px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href={backHref}
              className="p-2 rounded-lg bg-[#27272A] hover:bg-zinc-700 text-zinc-300 transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="font-serif font-bold text-base sm:text-lg">
                Simulador WhatsApp — {barbershopName}
              </h1>
              <p className="text-xs text-zinc-400">
                Instância:{" "}
                <span className="text-amber-400 font-medium">
                  {barbershop?.slug || slug || "padrão"}
                </span>{" "}
                • Bio do Instagram → Saudação + Link → Agendamento → Confirmação
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            <Link
              href="/admin"
              className="min-h-[44px] inline-flex items-center px-3 py-1.5 rounded-lg bg-[#27272A] hover:bg-zinc-700 text-xs text-[#D97706] font-medium border border-zinc-700 transition shrink-0"
            >
              Painel Admin
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-3xl w-full mx-auto flex-1 flex flex-col p-4 gap-4">
        {/* Controls */}
        <div className="bg-[#27272A] border border-zinc-700/80 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-3">
          <div className="flex-1">
            <label className="text-xs text-zinc-400 font-medium flex items-center gap-1.5 mb-1.5">
              <Smartphone className="w-3.5 h-3.5 text-[#D97706]" />
              Número do Cliente (Simulado)
            </label>
            <div className="flex gap-2">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="11999998888"
                className="flex-1 px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm text-[#F4F4F5]"
              />
              <button
                type="button"
                onClick={() => fetchMessages(phone)}
                className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs flex items-center gap-1.5 transition"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                />
                Atualizar
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={sending}
            onClick={() =>
              sendMessage(
                "Olá! Vim pelo link da bio do Instagram e gostaria de agendar um horário."
              )
            }
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#D97706] to-[#B45309] hover:opacity-95 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-[#D97706]/20 transition"
          >
            <Instagram className="w-4 h-4" />
            Simular clique na Bio do Insta
          </button>
        </div>

        {/* WhatsApp Chat Window */}
        <div className="wa-chat-dark flex-1 bg-[#0B141A] border border-zinc-800 rounded-2xl overflow-hidden flex flex-col min-h-[460px] shadow-2xl">
          {/* Chat Header */}
          <div className="bg-[#202C33] px-4 py-3 flex items-center gap-3 border-b border-zinc-800">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#D97706] to-[#92400E] flex items-center justify-center">
              <Flame className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="font-semibold text-sm text-[#E9EDEF]">
                {barbershopName}
              </p>
              <p className="text-[11px] text-emerald-400">
                Conta comercial • Resposta automática ativa
              </p>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[520px]">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-14 px-4 text-zinc-400">
                <p className="text-sm font-medium text-zinc-300">
                  Nenhuma mensagem nesta conversa ainda.
                </p>
                <p className="text-xs mt-1 max-w-sm">
                  Clique em{" "}
                  <strong className="text-[#D97706]">
                    Simular clique na Bio do Insta
                  </strong>{" "}
                  acima ou envie um &quot;Oi&quot; abaixo para receber a saudação
                  e o link exclusivo de agendamento de{" "}
                  <strong className="text-zinc-200">{barbershopName}</strong>.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isClient = msg.direction === "INBOUND";
                const timeStr = new Date(msg.createdAt).toLocaleTimeString(
                  "pt-BR",
                  {
                    hour: "2-digit",
                    minute: "2-digit",
                  }
                );
                return (
                  <div
                    key={msg.id}
                    className={`flex ${
                      isClient ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed shadow ${
                        isClient
                          ? "bg-[#005C4B] text-[#E9EDEF] rounded-tr-sm"
                          : "bg-[#202C33] text-[#E9EDEF] rounded-tl-sm border border-zinc-700/50"
                      }`}
                    >
                      <div>{renderMessageWithLinks(msg.body)}</div>
                      <div className="text-[10px] text-zinc-400 text-right mt-1">
                        {timeStr}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(inputText);
            }}
            className="bg-[#202C33] p-3 flex items-center gap-2 border-t border-zinc-800"
          >
            <input
              type="text"
              placeholder="Digite uma mensagem como cliente (ex: Oi, quero agendar)..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#2A3942] text-sm text-[#E9EDEF] placeholder:text-zinc-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || sending}
              className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white transition"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function SimulatorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#121212] flex items-center justify-center text-zinc-400 text-sm">
          Carregando simulador...
        </div>
      }
    >
      <SimulatorContent />
    </Suspense>
  );
}
