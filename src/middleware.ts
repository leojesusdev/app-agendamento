import { NextRequest, NextResponse } from "next/server";
import { extractSubdomainFromHost } from "@/lib/tenant";

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, uploads, etc.
     */
    "/((?!api|_next/static|_next/image|favicon.ico|uploads/).*)",
  ],
};

export function middleware(req: NextRequest) {
  const host = req.headers.get("host");
  const subdomain = extractSubdomainFromHost(host);

  if (!subdomain) {
    return NextResponse.next();
  }

  const { pathname, search } = req.nextUrl;

  // Already rewritten or admin/super-admin routes
  if (
    pathname.startsWith(`/b/${subdomain}`) ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/super-admin")
  ) {
    return NextResponse.next();
  }

  // Rewrite root of subdomain -> /b/[slug]
  if (pathname === "/" || pathname === "") {
    const url = req.nextUrl.clone();
    url.pathname = `/b/${subdomain}`;
    url.search = search;
    return NextResponse.rewrite(url);
  }

  // Rewrite /agendamento/[token] on subdomain -> /agendamento/[token] (token is globally unique)
  if (pathname.startsWith("/agendamento/")) {
    return NextResponse.next();
  }

  // Rewrite /simulador on subdomain -> /simulador?slug=[subdomain]
  if (pathname === "/simulador") {
    const url = req.nextUrl.clone();
    url.searchParams.set("slug", subdomain);
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}
