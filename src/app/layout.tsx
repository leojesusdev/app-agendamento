import type { Metadata } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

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
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${playfair.variable} ${jakarta.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(localStorage.getItem("agendabarber_theme")==="light"){document.documentElement.classList.add("admin-light");}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen bg-[var(--md-bg)] text-[var(--md-on-surface)] antialiased transition-colors selection:bg-[#D97706]/30 selection:text-[var(--md-on-surface)]">
        {children}
      </body>
    </html>
  );
}
