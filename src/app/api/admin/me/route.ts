import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/tokens";
import { checkNeedsAdminSetup } from "@/lib/admin-setup";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    const { needsSetup } = await checkNeedsAdminSetup();
    return NextResponse.json({
      authenticated: false,
      needsSetup,
    });
  }

  return NextResponse.json({
    authenticated: true,
    needsSetup: false,
    user: {
      id: session.userId,
      email: session.email,
      name: session.name,
    },
  });
}
