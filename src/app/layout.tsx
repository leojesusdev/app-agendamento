import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgendaBarber — Plataforma de Agendamento para Barbearias",
  description:
    "Sistema SaaS completo de agendamento online, gestão financeira e WhatsApp individual para barbearias.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-[#121212] text-[#F4F4F5] selection:bg-[#D97706]/30 selection:text-[#F4F4F5]">
        {children}
      </body>
    </html>
  );
}
