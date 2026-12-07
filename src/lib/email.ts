export interface SendResetEmailResult {
  sent: boolean;
  provider: "resend" | "simulator";
  previewUrl?: string;
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  resetUrl: string;
  barbershopName?: string;
}): Promise<SendResetEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.EMAIL_FROM || "Navalha & Brasa <onboarding@resend.dev>";
  const shopName = params.barbershopName || "Barbearia Navalha & Brasa";

  if (!apiKey) {
    console.log(
      `[EMAIL SIMULATOR] Link de recuperação para ${params.to}: ${params.resetUrl}`
    );
    return {
      sent: true,
      provider: "simulator",
      previewUrl: params.resetUrl,
    };
  }

  const html = `
    <div style="font-family: Arial, sans-serif; background:#121212; color:#F4F4F5; padding:32px; border-radius:12px; max-width:520px; margin:0 auto;">
      <h2 style="color:#D97706; margin-top:0;">${shopName}</h2>
      <p>Olá, <strong>${params.name}</strong>!</p>
      <p>Recebemos uma solicitação para redefinir a senha do seu Painel Administrativo.</p>
      <p style="margin:24px 0;">
        <a href="${params.resetUrl}" style="background:#D97706; color:#FFFFFF; padding:12px 24px; border-radius:8px; text-decoration:none; font-weight:bold; display:inline-block;">
          Redefinir Minha Senha
        </a>
      </p>
      <p style="font-size:12px; color:#A1A1AA;">
        Este link expira em 1 hora. Se você não solicitou a alteração, pode ignorar este e-mail com segurança.
      </p>
    </div>
  `;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: `Recuperação de Senha — ${shopName}`,
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Resend API error:", errText);
      return { sent: false, provider: "resend" };
    }

    return { sent: true, provider: "resend" };
  } catch (error) {
    console.error("Send email error:", error);
    return { sent: false, provider: "resend" };
  }
}
