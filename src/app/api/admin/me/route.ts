import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/tokens";
import { getBarbershopPublicUrl } from "@/lib/tenant";

export async function GET(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({
      authenticated: false,
      needsSetup: false,
    });
  }

  let barbershop: {
    id: string;
    name: string;
    slug: string;
    publicUrl: string;
  } | null = null;

  if (session.barbershopId) {
    const b = await prisma.barbershop.findUnique({
      where: { id: session.barbershopId },
      select: { id: true, name: true, slug: true },
    });
    if (b) {
      barbershop = {
        ...b,
        publicUrl: getBarbershopPublicUrl(b.slug, req.url),
      };
    }
  }

  return NextResponse.json({
    authenticated: true,
    needsSetup: false,
    user: {
      id: session.userId,
      email: session.email,
      name: session.name,
      role: session.role,
      barbershopId: session.barbershopId,
      barbershop,
    },
  });
}
