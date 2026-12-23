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

export function signBookingToken(phone: string): string {
  return signPayload({
    type: "booking",
    phone,
    exp: Date.now() + 1000 * 60 * 60 * 48, // 48 hours
  });
}

export function verifyBookingToken(token: string): { phone: string } | null {
  const data = verifySignedPayload<{ type: string; phone: string }>(token);
  if (!data || data.type !== "booking" || !data.phone) return null;
  return { phone: data.phone };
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
