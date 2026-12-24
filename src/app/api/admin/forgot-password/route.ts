import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getAppBaseUrl } from "@/lib/whatsapp";
import { sendPasswordResetEmail } from "@/lib/email";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit({
      scope: "forgot-ip",
      key: ip,
      maxAttempts: 8,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      console.warn(`[SECURITY] Forgot-password IP rate limit exceeded (${ip})`);
      return NextResponse.json(
        {
          error: `Muitas solicitações de recuperação. Aguarde ${ipLimit.retryAfterSec} segundos e tente novamente.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(ipLimit.retryAfterSec) },
        }
      );
    }

    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Informe um e-mail válido." },
        { status: 400 }
      );
    }

    const emailLimit = checkRateLimit({
      scope: "forgot-email",
      key: email,
      maxAttempts: 3,
      windowMs: 15 * 60 * 1000,
    });
    if (!emailLimit.allowed) {
      console.warn(`[SECURITY] Forgot-password email rate limit exceeded`);
      return NextResponse.json(
        {
          error: `Já enviamos solicitações recentes para este e-mail. Aguarde ${emailLimit.retryAfterSec} segundos.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(emailLimit.retryAfterSec) },
        }
      );
    }

    const user = await prisma.adminUser.findUnique({ where: { email } });

    if (!user) {
      // Safe generic response
      return NextResponse.json({
        ok: true,
        message:
          "Se este e-mail estiver cadastrado, enviamos as instruções de recuperação de senha.",
      });
    }

    const token = crypto.randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // 1 hour

    await prisma.passwordResetToken.create({
      data: {
        token,
        adminUserId: user.id,
        expiresAt,
      },
    });

    const barbershop = user.barbershopId
      ? await prisma.barbershop.findUnique({
          where: { id: user.barbershopId },
          select: { name: true },
        })
      : null;

    const baseUrl = getAppBaseUrl(req.url);
    const resetUrl = `${baseUrl}/admin/redefinir-senha/${token}`;

    const emailResult = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
      barbershopName: barbershop?.name || "Corte Agendado",
    });

    if (!emailResult.sent) {
      return NextResponse.json(
        {
          error:
            emailResult.error ||
            "Não foi possível enviar o e-mail de recuperação no momento. Tente novamente ou acione o suporte.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      message:
        "Enviamos um e-mail com o link para redefinir sua senha. Verifique sua caixa de entrada e spam.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json(
      { error: "Erro ao solicitar recuperação de senha." },
      { status: 500 }
    );
  }
}
