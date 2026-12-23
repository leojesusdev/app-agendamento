import type { Metadata } from "next";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import BookingClient from "@/components/BookingClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const barbershop = await prisma.barbershop.findUnique({
      where: { slug: slug.toLowerCase().trim() },
      select: { name: true, slogan: true },
    });
    if (barbershop) {
      return {
        title: `${barbershop.name} — Agendamento Online`,
        description:
          barbershop.slogan ||
          `Agende seu horário online na ${barbershop.name}.`,
      };
    }
  } catch {
    // fallback if db unavailable during build
  }
  return {
    title: "Agendamento Online — Corte Agendado",
    description: "Agende seu horário online com praticidade.",
  };
}

export default async function BarbershopPublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--md-bg)] text-[var(--md-on-surface-variant)]">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#D97706] border-t-transparent" />
          <p className="text-sm">Carregando barbearia...</p>
        </div>
      }
    >
      <BookingClient slug={slug} />
    </Suspense>
  );
}
