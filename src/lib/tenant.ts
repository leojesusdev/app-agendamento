export const RESERVED_SLUGS = new Set([
  "www",
  "app",
  "admin",
  "super-admin",
  "superadmin",
  "api",
  "cadastro",
  "login",
  "register",
  "simulador",
  "agendamento",
  "b",
  "static",
  "assets",
  "mail",
  "ftp",
  "support",
  "suporte",
  "docs",
  "blog",
  "status",
]);

export const DEFAULT_OPENING_HOURS = {
  "0": { label: "Domingo", closed: true, open: "09:00", close: "18:00" },
  "1": { label: "Segunda-feira", closed: true, open: "09:00", close: "19:00" },
  "2": { label: "Terça-feira", closed: false, open: "09:00", close: "19:00" },
  "3": { label: "Quarta-feira", closed: false, open: "09:00", close: "19:00" },
  "4": { label: "Quinta-feira", closed: false, open: "09:00", close: "19:00" },
  "5": { label: "Sexta-feira", closed: false, open: "09:00", close: "19:00" },
  "6": { label: "Sábado", closed: false, open: "08:00", close: "18:00" },
};

export function slugifyBarbershopName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function isValidSlug(slug: string): boolean {
  if (!slug || slug.length < 3 || slug.length > 48) return false;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return false;
  if (RESERVED_SLUGS.has(slug)) return false;
  return true;
}

/**
 * Extracts tenant subdomain from a Host header.
 * Works with:
 * - ROOT_DOMAIN env var (e.g. "agendabarber.com.br" -> "navalha.agendabarber.com.br" => "navalha")
 * - Localhost subdomains (e.g. "navalha.localhost:3000" => "navalha")
 * Returns null for apex domain, www, or *.vercel.app preview URLs (which use /b/[slug]).
 */
export function extractSubdomainFromHost(hostHeader: string | null): string | null {
  if (!hostHeader) return null;
  const host = hostHeader.split(":")[0].toLowerCase().trim();
  if (!host) return null;

  // Local development: slug.localhost
  if (host.endsWith(".localhost")) {
    const sub = host.slice(0, -".localhost".length);
    if (sub && !sub.includes(".") && !RESERVED_SLUGS.has(sub)) {
      return sub;
    }
    return null;
  }

  // Default preview/IP-based domains use path fallback /b/[slug]
  if (
    host.endsWith(".vercel.app") ||
    host.endsWith(".sslip.io") ||
    host.endsWith(".nip.io") ||
    host.endsWith(".hstgr.cloud") ||
    host === "localhost" ||
    /^\d+\.\d+\.\d+\.\d+$/.test(host)
  ) {
    return null;
  }

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.toLowerCase().trim();
  if (rootDomain) {
    if (host === rootDomain || host === `www.${rootDomain}`) return null;
    if (host.endsWith(`.${rootDomain}`)) {
      const sub = host.slice(0, -(rootDomain.length + 1));
      if (sub && !sub.includes(".") && !RESERVED_SLUGS.has(sub)) {
        return sub;
      }
    }
    return null;
  }

  // Fallback heuristic for custom domains with 3+ parts (e.g. slug.domain.com)
  const parts = host.split(".");
  if (parts.length >= 3) {
    const sub = parts[0];
    if (sub && !RESERVED_SLUGS.has(sub)) {
      return sub;
    }
  }
  return null;
}

/**
 * Returns the public booking URL for a barbershop.
 * Uses subdomain when NEXT_PUBLIC_ROOT_DOMAIN is configured, otherwise /b/[slug]
 * so it works out-of-the-box on Vercel free tier (*.vercel.app) and localhost.
 */
export function getBarbershopPublicUrl(slug: string, requestUrl?: string): string {
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.toLowerCase().trim();
  if (rootDomain) {
    const protocol = rootDomain.includes("localhost") ? "http" : "https";
    return `${protocol}://${slug}.${rootDomain}`;
  }
  let base = process.env.APP_URL?.replace(/\/$/, "") || "";
  if (!base && requestUrl) {
    try {
      base = new URL(requestUrl).origin;
    } catch {
      // ignore
    }
  }
  if (!base) base = "http://localhost:3000";
  return `${base}/b/${slug}`;
}
