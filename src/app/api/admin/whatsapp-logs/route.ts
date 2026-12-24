import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOwnerSession, maskSensitiveTokens } from "@/lib/tokens";
import { requireActiveSubscription } from "@/lib/subscription";
import { isNonIndividualWhatsAppTarget } from "@/lib/whatsapp";

export async function GET() {
  const session = await getOwnerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const blocked = await requireActiveSubscription(session.barbershopId);
  if (blocked) return blocked;

  const rawMessages = await prisma.whatsAppMessage.findMany({
    where: { barbershopId: session.barbershopId },
    orderBy: { createdAt: "desc" },
    take: 80,
  });

  // Nunca expõe mensagens de grupo nem tokens completos no painel/histórico
  const messages = rawMessages
    .filter((m) => !isNonIndividualWhatsAppTarget(m.phone))
    .slice(0, 50)
    .map((m) => ({
      ...m,
      body: maskSensitiveTokens(m.body),
    }));

  return NextResponse.json({ messages });
}
