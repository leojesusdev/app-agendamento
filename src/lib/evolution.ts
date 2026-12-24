export interface EvolutionCreds {
  apiUrl: string;
  apiKey: string;
}

export function resolveEvolutionCreds(barbershop?: {
  whatsappApiUrl?: string | null;
  whatsappApiKey?: string | null;
}): EvolutionCreds | null {
  const apiUrl = (
    barbershop?.whatsappApiUrl ||
    process.env.EVOLUTION_API_URL ||
    ""
  )
    .trim()
    .replace(/\/$/, "");
  const apiKey = (
    barbershop?.whatsappApiKey ||
    process.env.EVOLUTION_API_KEY ||
    ""
  ).trim();

  if (!apiUrl || !apiKey) return null;
  return { apiUrl, apiKey };
}

export type EvolutionConnectionState =
  | "open"
  | "connecting"
  | "close"
  | "not_found"
  | "error";

export async function getEvolutionInstanceState(
  creds: EvolutionCreds,
  instanceName: string
): Promise<EvolutionConnectionState> {
  try {
    const res = await fetch(
      `${creds.apiUrl}/instance/connectionState/${encodeURIComponent(instanceName)}`,
      {
        method: "GET",
        headers: { apikey: creds.apiKey },
        cache: "no-store",
      }
    );
    if (res.status === 404) return "not_found";
    if (!res.ok) return "error";
    const data = await res.json();
    const state = String(
      data?.instance?.state || data?.state || "close"
    ).toLowerCase();
    if (state === "open") return "open";
    if (state === "connecting") return "connecting";
    return "close";
  } catch {
    return "error";
  }
}

export async function connectEvolutionInstance(params: {
  creds: EvolutionCreds;
  instanceName: string;
  webhookUrl: string;
}): Promise<{
  ok: boolean;
  status: EvolutionConnectionState;
  qrcodeBase64?: string | null;
  pairingCode?: string | null;
  error?: string;
}> {
  const { creds, instanceName, webhookUrl } = params;
  const webhookSecret = (process.env.WHATSAPP_WEBHOOK_SECRET || "").trim();
  const webhookHeaders = webhookSecret
    ? { "x-webhook-secret": webhookSecret }
    : undefined;

  try {
    // 1. Tenta criar a instância (se já existir, seguimos para conectar/gerar QR)
    const createRes = await fetch(`${creds.apiUrl}/instance/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: creds.apiKey,
      },
      body: JSON.stringify({
        instanceName,
        integration: "WHATSAPP-BAILEYS",
        qrcode: true,
        webhook: {
          url: webhookUrl,
          byEvents: false,
          base64: false,
          ...(webhookHeaders ? { headers: webhookHeaders } : {}),
          events: ["MESSAGES_UPSERT"],
        },
      }),
    });

    let qrFromCreate: string | null = null;
    let pairingFromCreate: string | null = null;

    if (createRes.ok) {
      const createData = await createRes.json().catch(() => ({}));
      qrFromCreate = createData?.qrcode?.base64 || null;
      pairingFromCreate = createData?.qrcode?.pairingCode || null;
    }

    // 2. Garante que o webhook está apontando para a barbearia correta
    await fetch(
      `${creds.apiUrl}/webhook/set/${encodeURIComponent(instanceName)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: creds.apiKey,
        },
        body: JSON.stringify({
          webhook: {
            enabled: true,
            url: webhookUrl,
            webhookByEvents: false,
            webhookBase64: false,
            ...(webhookHeaders ? { headers: webhookHeaders } : {}),
            events: ["MESSAGES_UPSERT"],
          },
        }),
      }
    ).catch(() => {
      // ignora caso a versão da Evolution já tenha configurado no create
    });

    if (qrFromCreate) {
      return {
        ok: true,
        status: "connecting",
        qrcodeBase64: qrFromCreate,
        pairingCode: pairingFromCreate,
      };
    }

    // 3. Verifica se já está conectado
    const currentState = await getEvolutionInstanceState(creds, instanceName);
    if (currentState === "open") {
      return {
        ok: true,
        status: "open",
        qrcodeBase64: null,
        pairingCode: null,
      };
    }

    // 4. Solicita QR Code de conexão
    const connectRes = await fetch(
      `${creds.apiUrl}/instance/connect/${encodeURIComponent(instanceName)}`,
      {
        method: "GET",
        headers: { apikey: creds.apiKey },
        cache: "no-store",
      }
    );

    if (!connectRes.ok) {
      return {
        ok: false,
        status: "error",
        error: `Evolution API retornou erro HTTP ${connectRes.status} ao gerar o QR Code.`,
      };
    }

    const connectData = await connectRes.json().catch(() => ({}));
    const qrcodeBase64 =
      connectData?.base64 || connectData?.qrcode?.base64 || null;
    const pairingCode =
      connectData?.pairingCode || connectData?.qrcode?.pairingCode || null;

    return {
      ok: true,
      status: qrcodeBase64 ? "connecting" : currentState,
      qrcodeBase64,
      pairingCode,
    };
  } catch (err) {
    return {
      ok: false,
      status: "error",
      error:
        err instanceof Error
          ? `Falha ao conectar na Evolution API: ${err.message}`
          : "Falha de comunicação com o servidor da Evolution API.",
    };
  }
}

export async function logoutEvolutionInstance(
  creds: EvolutionCreds,
  instanceName: string
): Promise<boolean> {
  try {
    const res = await fetch(
      `${creds.apiUrl}/instance/logout/${encodeURIComponent(instanceName)}`,
      {
        method: "DELETE",
        headers: { apikey: creds.apiKey },
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}
