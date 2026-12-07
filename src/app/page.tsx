import { Suspense } from "react";
import BookingClient from "@/components/BookingClient";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#121212] text-zinc-400 text-sm">
          Carregando Navalha &amp; Brasa...
        </div>
      }
    >
      <BookingClient />
    </Suspense>
  );
}
