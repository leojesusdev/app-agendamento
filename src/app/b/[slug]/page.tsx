import { Suspense } from "react";
import BookingClient from "@/components/BookingClient";

export default async function BarbershopPublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-400">
          Carregando barbearia...
        </div>
      }
    >
      <BookingClient slug={slug} />
    </Suspense>
  );
}
