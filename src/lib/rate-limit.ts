import { NextRequest } from "next/server";

interface BucketEntry {
  count: number;
  resetAt: number;
  failures: number;
}

const buckets = new Map<string, BucketEntry>();

// Periodic cleanup to avoid unbounded memory growth
let lastCleanup = Date.now();
function cleanupExpired(now: number) {
  if (now - lastCleanup < 60_000) return;
  lastCleanup = now;
  for (const [key, entry] of buckets.entries()) {
    if (now > entry.resetAt) {
      buckets.delete(key);
    }
  }
}

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    return fwd.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
  attempts: number;
  requiresChallenge: boolean;
}

/**
 * Checks and increments a rate-limit bucket.
 */
export function checkRateLimit(params: {
  scope: string;
  key: string;
  maxAttempts: number;
  windowMs: number;
  challengeAfter?: number;
}): RateLimitResult {
  const now = Date.now();
  cleanupExpired(now);

  const bucketKey = `${params.scope}:${params.key}`;
  const existing = buckets.get(bucketKey);

  if (!existing || now > existing.resetAt) {
    buckets.set(bucketKey, {
      count: 1,
      resetAt: now + params.windowMs,
      failures: 0,
    });
    return {
      allowed: true,
      remaining: Math.max(0, params.maxAttempts - 1),
      retryAfterSec: 0,
      attempts: 1,
      requiresChallenge: false,
    };
  }

  existing.count += 1;
  const remaining = Math.max(0, params.maxAttempts - existing.count);
  const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  const challengeAfter = params.challengeAfter ?? Math.max(3, Math.floor(params.maxAttempts / 2));

  if (existing.count > params.maxAttempts) {
    console.warn(
      `[SECURITY] Rate-limit excedido: scope=${params.scope} attempts=${existing.count}`
    );
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec,
      attempts: existing.count,
      requiresChallenge: true,
    };
  }

  return {
    allowed: true,
    remaining,
    retryAfterSec: 0,
    attempts: existing.count,
    requiresChallenge: existing.count >= challengeAfter,
  };
}

/**
 * Records a failed auth attempt and computes a progressive delay (ms) without blocking the 1st failure.
 */
export function recordAuthFailure(params: {
  scope: string;
  key: string;
  windowMs: number;
  maxFailures: number;
}): {
  blocked: boolean;
  failures: number;
  delayMs: number;
  retryAfterSec: number;
  requiresChallenge: boolean;
} {
  const now = Date.now();
  cleanupExpired(now);

  const bucketKey = `${params.scope}:${params.key}`;
  const existing = buckets.get(bucketKey);

  if (!existing || now > existing.resetAt) {
    buckets.set(bucketKey, {
      count: 1,
      resetAt: now + params.windowMs,
      failures: 1,
    });
    return {
      blocked: false,
      failures: 1,
      delayMs: 0,
      retryAfterSec: 0,
      requiresChallenge: false,
    };
  }

  existing.failures += 1;
  existing.count += 1;
  const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  const delayMs =
    existing.failures <= 1
      ? 0
      : Math.min(3000, 400 * Math.pow(2, existing.failures - 2));

  if (existing.failures >= params.maxFailures) {
    console.warn(
      `[SECURITY] Alerta de força bruta: scope=${params.scope} failures=${existing.failures}`
    );
  }

  return {
    blocked: existing.failures >= params.maxFailures,
    failures: existing.failures,
    delayMs,
    retryAfterSec,
    requiresChallenge: existing.failures >= 3,
  };
}

export function getAuthFailureStatus(params: {
  scope: string;
  key: string;
  maxFailures: number;
}): { blocked: boolean; failures: number; retryAfterSec: number; requiresChallenge: boolean } {
  const now = Date.now();
  const bucketKey = `${params.scope}:${params.key}`;
  const existing = buckets.get(bucketKey);
  if (!existing || now > existing.resetAt) {
    return { blocked: false, failures: 0, retryAfterSec: 0, requiresChallenge: false };
  }
  const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return {
    blocked: existing.failures >= params.maxFailures,
    failures: existing.failures,
    retryAfterSec,
    requiresChallenge: existing.failures >= 3,
  };
}

export function clearAuthFailures(scope: string, key: string): void {
  buckets.delete(`${scope}:${key}`);
}

export function sleepMs(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}
