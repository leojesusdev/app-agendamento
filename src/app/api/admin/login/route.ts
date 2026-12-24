import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ADMIN_COOKIE_NAME, signAdminSession } from "@/lib/tokens";
import {
  clearAuthFailures,
  getAuthFailureStatus,
  getClientIp,
  recordAuthFailure,
  sleepMs,
} from "@/lib/rate-limit";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES_PER_ACCOUNT = 6;
const MAX_FAILURES_PER_IP = 15;

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Informe e-mail e senha." },
        { status: 400 }
      );
    }

    const ipStatus = getAuthFailureStatus({
      scope: "login:ip",
      key: ip,
      maxFailures: MAX_FAILURES_PER_IP,
    });
    const acctStatus = getAuthFailureStatus({
      scope: "login:email",
      key: email,
      maxFailures: MAX_FAILURES_PER_ACCOUNT,
    });

    if (ipStatus.blocked || acctStatus.blocked) {
      const retryAfter = Math.max(ipStatus.retryAfterSec, acctStatus.retryAfterSec);
      return NextResponse.json(
        {
          error: `Muitas tentativas de login. Aguarde ${Math.ceil(retryAfter / 60)} minuto(s) e tente novamente.`,
          retryAfterSec: retryAfter,
        },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfter) },
        }
      );
    }

    const user = await prisma.adminUser.findUnique({
      where: { email },
      include: {
        barbershop: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;

    if (!user || !valid) {
      const ipFail = recordAuthFailure({
        scope: "login:ip",
        key: ip,
        windowMs: LOGIN_WINDOW_MS,
        maxFailures: MAX_FAILURES_PER_IP,
      });
      const acctFail = recordAuthFailure({
        scope: "login:email",
        key: email,
        windowMs: LOGIN_WINDOW_MS,
        maxFailures: MAX_FAILURES_PER_ACCOUNT,
      });
      const delay = Math.max(ipFail.delayMs, acctFail.delayMs);
      if (delay > 0) {
        await sleepMs(delay);
      }

      if (ipFail.blocked || acctFail.blocked) {
        const retryAfter = Math.max(ipFail.retryAfterSec, acctFail.retryAfterSec);
        return NextResponse.json(
          {
            error: `Muitas tentativas inválidas. Aguarde ${Math.ceil(retryAfter / 60)} minuto(s) para tentar novamente.`,
            retryAfterSec: retryAfter,
          },
          {
            status: 429,
            headers: { "Retry-After": String(retryAfter) },
          }
        );
      }

      return NextResponse.json(
        {
          error: "Credenciais inválidas.",
          requiresChallenge: ipFail.requiresChallenge || acctFail.requiresChallenge,
        },
        { status: 401 }
      );
    }

    // Login bem-sucedido: limpa contadores de falha desta conta
    clearAuthFailures("login:email", email);

    const token = signAdminSession({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      barbershopId: user.barbershopId,
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        barbershopId: user.barbershopId,
        barbershop: user.barbershop,
      },
    });

    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (error) {
    console.error("Admin login error:", error);
    return NextResponse.json(
      { error: "Erro ao fazer login." },
      { status: 500 }
    );
  }
}
