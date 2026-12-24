import crypto from "crypto";
import { cookies } from "next/headers";

const SECRET =
  process.env.AUTH_SECRET || "navalha-e-brasa-dev-secret-troque-em-producao-2026";
export const ADMIN_COOKIE_NAME = "nb_admin_session";

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(input: string): string {
  const pad = 4 - (input.length % 4);
  const base64 =
    input.replace(/-/g, "+").replace(/_/g, "/") + (pad < 4 ? "=".repeat(pad) : "");
  return Buffer.from(base64, "base64").toString("utf8");
}

function signPayload(payloadObj: Record<string, unknown>): string {
  const payload = base64UrlEncode(JSON.stringify(payloadObj));
  const sig = base64UrlEncode(
    crypto.createHmac("sha256", SECRET).update(payload).digest()
  );
  return `${payload}.${sig}`;
}

function verifySignedPayload<T>(token: string): T | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac("sha256", SECRET).update(payload).digest()
    );
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

    const decoded = JSON.parse(base64UrlDecode(payload)) as T & { exp?: number };
    if (decoded.exp && Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

import { prisma } from "./prisma";

const DEFAULT_BOOKING_TOKEN_TTL_MIN = 30;

export function getBookingTokenTtlMinutes(): number {
  const raw = Number(process.env.BOOKING_TOKEN_TTL_MIN || DEFAULT_BOOKING_TOKEN_TTL_MIN);
  if (!Number.isFinite(raw) || raw < 5 || raw > 1440) {
    return DEFAULT_BOOKING_TOKEN_TTL_MIN;
  }
  return Math.round(raw);
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Masks booking (?t=...) and management (/agendamento/...) tokens before storing
 * in WhatsApp history, logs, or returning to admin panels.
 */
export function maskSensitiveTokens(text: string): string {
  return text
    .replace(/([?&]t=)([^&\s]+)/gi, "$1[TOKEN_OCULTO]")
    .replace(/(\/agendamento\/)([A-Za-z0-9_-]{8,})/gi, "$1[TOKEN_OCULTO]");
}

/**
 * Issues a short-lived, single-use, revocable booking token bound to barbershop + customer phone.
 * Automatically revokes any previous unused tokens for the same customer in this barbershop.
 */
export async function issueBookingAccessToken(params: {
  barbershopId: string;
  customerPhone: string;
}): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = hashOpaqueToken(rawToken);
  const ttlMin = getBookingTokenTtlMinutes();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMin * 60 * 1000);

  await prisma.$transaction([
    prisma.bookingAccessToken.updateMany({
      where: {
        barbershopId: params.barbershopId,
        customerPhone: params.customerPhone,
        usedAt: null,
        revokedAt: null,
      },
      data: { revokedAt: now },
    }),
    prisma.bookingAccessToken.create({
      data: {
        tokenHash,
        barbershopId: params.barbershopId,
        customerPhone: params.customerPhone,
        expiresAt,
      },
    }),
  ]);

  return { rawToken, expiresAt };
}

/**
 * Verifies an active, unconsumed, non-revoked, non-expired booking token bound to a barbershop.
 * Legacy HMAC tokens (with a dot separator) are always rejected.
 */
export async function verifyBookingAccessToken(params: {
  rawToken: string;
  barbershopId: string;
}): Promise<{ phone: string; tokenId: string } | null> {
  const raw = params.rawToken.trim();
  if (!raw || raw.includes(".") || raw.length < 16 || raw.length > 128) {
    return null;
  }

  const tokenHash = hashOpaqueToken(raw);
  const record = await prisma.bookingAccessToken.findUnique({
    where: { tokenHash },
  });

  if (!record) return null;
  if (record.barbershopId !== params.barbershopId) return null;
  if (record.usedAt !== null || record.revokedAt !== null) return null;
  if (record.expiresAt <= new Date()) return null;

  return { phone: record.customerPhone, tokenId: record.id };
}

/**
 * Atomically consumes a single-use booking token and binds it to the created appointment.
 * Returns false if already used, expired, revoked, or bound to another barbershop.
 */
export async function consumeBookingAccessToken(params: {
  rawToken: string;
  barbershopId: string;
  appointmentId: string;
}): Promise<boolean> {
  const raw = params.rawToken.trim();
  if (!raw || raw.includes(".")) return false;

  const tokenHash = hashOpaqueToken(raw);
  const now = new Date();
  const res = await prisma.bookingAccessToken.updateMany({
    where: {
      tokenHash,
      barbershopId: params.barbershopId,
      usedAt: null,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    data: {
      usedAt: now,
      appointmentId: params.appointmentId,
    },
  });

  return res.count === 1;
}

export async function revokeBookingAccessToken(rawToken: string): Promise<void> {
  const raw = rawToken.trim();
  if (!raw) return;
  const tokenHash = hashOpaqueToken(raw);
  await prisma.bookingAccessToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export function generateManageToken(): string {
  return crypto.randomBytes(18).toString("base64url");
}

export type AdminRole = "OWNER" | "SUPER_ADMIN";

export interface AdminSessionPayload {
  type: "admin";
  userId: string;
  email: string;
  name: string;
  role: AdminRole;
  barbershopId: string | null;
  exp: number;
}

export function signAdminSession(user: {
  id: string;
  email: string;
  name: string;
  role: string;
  barbershopId: string | null;
}): string {
  return signPayload({
    type: "admin",
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "OWNER",
    barbershopId: user.barbershopId,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  });
}

export function verifyAdminSession(token: string): AdminSessionPayload | null {
  const data = verifySignedPayload<AdminSessionPayload>(token);
  if (!data || data.type !== "admin" || !data.userId) return null;
  return data;
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyAdminSession(token);
}

export async function getOwnerSession(): Promise<
  (AdminSessionPayload & { barbershopId: string }) | null
> {
  const session = await getAdminSession();
  if (!session || !session.barbershopId) return null;
  return session as AdminSessionPayload & { barbershopId: string };
}

export async function getSuperAdminSession(): Promise<AdminSessionPayload | null> {
  const session = await getAdminSession();
  if (!session || session.role !== "SUPER_ADMIN") return null;
  return session;
}
