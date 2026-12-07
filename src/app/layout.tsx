import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Barbearia Navalha & Brasa — Agendamento Online",
  description:
    "Tradição no fio, precisão no corte. Agende seu horário na Barbearia Navalha & Brasa.",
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
