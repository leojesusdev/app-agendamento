import { NextResponse } from "next/server";

// Legacy single-tenant setup endpoint replaced by /api/auth/register in SaaS mode
export async function POST() {
  return NextResponse.json(
    { error: "Use /cadastro para criar sua conta de barbearia." },
    { status: 410 }
  );
}
