"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  QrCode,
  RefreshCw,
  Unplug,
  AlertTriangle,
} from "lucide-react";

interface EvolutionConnectCardProps {
  apiUrl?: string | null;
  apiKey?: string | null;
  instanceName?: string | null;
  slug?: string;
}

export default function EvolutionConnectCard({
  apiUrl,
  apiKey,
  instanceName,
  slug,
}: EvolutionConnectCardProps) {
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [status, setStatus] = useState<string>("close");
  const [resolvedInstance, setResolvedInstance] = useState(
    instanceName || slug || ""
  );
  const [webhookUrl, setWebhookUrl] = useState("");
  const [qrcodeBase64, setQrcodeBase64] = useState<string | null>(null);
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const checkStatus = useCallback(async () => {
    setChecking(true);
    try {
      const res = await fetch("/api/admin/whatsapp/evolution");
      if (!res.ok) return;
      const data = await res.json();
      setConfigured(Boolean(data.configured));
      setStatus(data.status || "close");
      setResolvedInstance(data.instanceName || instanceName || slug || "");
      setWebhookUrl(data.webhookUrl || "");
      if (data.status === "open") {
        setQrcodeBase64(null);
        setPairingCode(null);
      }
    } finally {
      setChecking(false);
    }
  }, [instanceName, slug]);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  // Atualiza status automaticamente enquanto o QR Code está aberto
  useEffect(() => {
    if (!qrcodeBase64 || status === "open") return;
    const timer = setInterval(() => {
      checkStatus();
    }, 5000);
    return () => clearInterval(timer);
  }, [qrcodeBase64, status, checkStatus]);

  async function handleConnect() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/whatsapp/evolution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "connect",
          whatsappApiUrl: apiUrl || undefined,
          whatsappApiKey: apiKey || undefined,
          instanceName: instanceName || slug || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Não foi possível gerar o QR Code.");
        return;
      }
      setConfigured(true);
      setStatus(data.status || "connecting");
      setResolvedInstance(data.instanceName || resolvedInstance);
      setWebhookUrl(data.webhookUrl || webhookUrl);
      setQrcodeBase64(data.qrcodeBase64 || null);
      setPairingCode(data.pairingCode || null);
    } catch {
      setError("Erro de conexão ao chamar a Evolution API.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDisconnect() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/whatsapp/evolution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "disconnect",
          whatsappApiUrl: apiUrl || undefined,
          whatsappApiKey: apiKey || undefined,
          instanceName: resolvedInstance || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatus(data.status || "close");
        setQrcodeBase64(null);
        setPairingCode(null);
      } else {
        setError(data.error || "Não foi possível desconectar.");
      }
    } finally {
      setLoading(false);
    }
  }

  const isConnected = status === "open";

  return (
    <div className="rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-sm font-bold text-[var(--md-on-surface)]">
              Conexão por QR Code (Evolution API)
            </h4>
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                isConnected
                  ? "bg-emerald-500/15 text-emerald-400"
                  : status === "connecting"
                  ? "bg-amber-500/15 text-amber-400"
                  : "bg-zinc-800 text-zinc-400"
              }`}
            >
              {isConnected ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Conectado
                </>
              ) : status === "connecting" ? (
                "Aguardando leitura do QR Code"
              ) : (
                "Desconectado"
              )}
            </span>
          </div>
          <p className="text-xs text-[var(--md-on-surface-variant)] mt-1">
            Instância: <strong>{resolvedInstance || "automática"}</strong>
            {!configured && (
              <>
                {" "}
                • Configure <code className="text-[#D97706]">EVOLUTION_API_URL</code> e{" "}
                <code className="text-[#D97706]">EVOLUTION_API_KEY</code> no servidor (ou abaixo).
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={checkStatus}
            disabled={checking || loading}
            className="min-h-[44px] px-3 rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-container-high)] text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} />
            Atualizar
          </button>

          {isConnected ? (
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={loading}
              className="min-h-[44px] px-3.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Unplug className="w-4 h-4" />
              Desconectar
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConnect}
              disabled={loading}
              className="min-h-[44px] px-4 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <QrCode className="w-4 h-4" />
              )}
              {loading ? "Gerando QR Code..." : "Conectar / Gerar QR Code"}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-950/50 p-3 text-xs text-red-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {qrcodeBase64 && !isConnected && (
        <div className="flex flex-col sm:flex-row items-center gap-5 rounded-xl border border-[#D97706]/40 bg-[var(--md-primary-container)] p-4">
          <div className="rounded-xl bg-white p-3 shadow-lg shrink-0">
            <img
              src={
                qrcodeBase64.startsWith("data:")
                  ? qrcodeBase64
                  : `data:image/png;base64,${qrcodeBase64}`
              }
              alt="QR Code para conectar WhatsApp da barbearia"
              className="w-52 h-52 object-contain"
            />
          </div>
          <div className="space-y-2 text-xs sm:text-sm">
            <p className="font-bold text-[var(--md-on-surface)]">
              Escaneie com o WhatsApp da barbearia:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[var(--md-on-surface-variant)]">
              <li>Abra o WhatsApp Business no celular da barbearia.</li>
              <li>
                Toque em <strong>Aparelhos conectados</strong> →{" "}
                <strong>Conectar um aparelho</strong>.
              </li>
              <li>Aponte a câmera para este QR Code.</li>
            </ol>
            {pairingCode && (
              <p className="pt-1 text-xs">
                Código de pareamento:{" "}
                <strong className="font-mono text-[#D97706] tracking-wider">
                  {pairingCode}
                </strong>
              </p>
            )}
            <p className="text-xs text-[var(--md-on-surface-muted)]">
              O status é verificado automaticamente a cada 5 segundos.
            </p>
          </div>
        </div>
      )}

      {webhookUrl && (
        <p className="text-xs text-[var(--md-on-surface-variant)] break-all">
          Webhook configurado automaticamente:{" "}
          <code className="text-[#D97706]">{webhookUrl}</code>
        </p>
      )}
    </div>
  );
}
