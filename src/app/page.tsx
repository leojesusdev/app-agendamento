import type { Metadata } from "next";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Globe,
  MessageCircle,
  Scissors,
  ShieldCheck,
  TrendingUp,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: "AgendaBarber — Sistema de Agendamento para Barbearias",
  description:
    "Plataforma de agendamento online, gestão financeira e WhatsApp individual para barbearias. Teste grátis por 14 dias.",
};

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[var(--md-bg)] text-[var(--md-on-surface)]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5 min-h-[48px] min-w-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--md-primary-container)] text-[var(--md-primary)] border border-[#D97706]/40 shrink-0">
              <Scissors className="h-5 w-5" />
            </div>
            <div className="truncate">
              <span className="font-serif text-lg sm:text-xl font-bold tracking-tight text-[var(--md-on-surface)]">
                AgendaBarber
              </span>
              <span className="ml-2 hidden sm:inline-block rounded-md bg-[var(--md-surface-container-high)] px-2 py-0.5 text-xs font-semibold text-[var(--md-on-surface-variant)]">
                Plataforma
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle />
            <Link
              href="/b/navalha-e-brasa"
              className="hidden md:inline-flex items-center justify-center min-h-[44px] rounded-lg px-3.5 text-sm font-medium text-[var(--md-on-surface-variant)] transition hover:bg-[var(--md-surface-container)] hover:text-[var(--md-on-surface)]"
            >
              Ver demonstração
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center justify-center min-h-[44px] rounded-lg border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-3 sm:px-4 text-xs sm:text-sm font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-surface-container-high)]"
            >
              Entrar
            </Link>
            <Link
              href="/cadastro"
              className="inline-flex items-center justify-center min-h-[44px] rounded-lg bg-[#D97706] px-3 sm:px-4 text-xs sm:text-sm font-bold text-[#1A1308] whitespace-nowrap transition hover:bg-[#F59E0B]"
            >
              Testar grátis
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <main>
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-lg border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--md-on-surface)]">
              <Sparkles className="h-4 w-4 text-[var(--md-primary)] shrink-0" />
              <span>14 dias grátis — sem cartão de crédito para começar</span>
            </div>

            <h1 className="font-serif text-4xl font-bold leading-tight tracking-tight text-[var(--md-on-surface)] sm:text-5xl md:text-6xl">
              Sua barbearia com{" "}
              <span className="text-[var(--md-primary)]">agendamento online</span>{" "}
              e WhatsApp próprio
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--md-on-surface-variant)] sm:text-lg">
              Crie a conta da sua barbearia em menos de 1 minuto, ganhe seu
              endereço exclusivo e gerencie agenda, barbeiros, comissões e lucro
              líquido em um painel profissional.
            </p>

            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Link
                href="/cadastro"
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-lg bg-[#D97706] px-7 text-base font-bold text-[#1A1308] shadow-lg shadow-[#D97706]/15 transition hover:bg-[#F59E0B]"
              >
                Criar minha barbearia grátis
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/b/navalha-e-brasa"
                className="inline-flex min-h-[52px] items-center justify-center rounded-lg border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-7 text-base font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-surface-container-high)]"
              >
                Ver barbearia de exemplo
              </Link>
            </div>
          </div>

          {/* Features — Layered M3 Surface Cards */}
          <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Globe,
                title: "Endereço Exclusivo",
                desc: "Cada barbearia ganha seu próprio subdomínio e página vitrine pronta para colocar na bio do Instagram.",
              },
              {
                icon: MessageCircle,
                title: "WhatsApp Individual",
                desc: "Confirmações, reagendamentos e cancelamentos automáticos usando o WhatsApp da própria barbearia.",
              },
              {
                icon: Calendar,
                title: "Agenda Inteligente 24h",
                desc: "Turnos por barbeiro, pausas, bloqueios pontuais e link de autoatendimento para o cliente.",
              },
              {
                icon: TrendingUp,
                title: "Painel Financeiro",
                desc: "Acompanhe faturamento bruto, custos, comissões por barbeiro e lucro líquido em tempo real.",
              },
            ].map((f) => (
              <div
                key={f.title}
                className="rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-6 transition hover:border-[var(--md-outline)]"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] border border-[var(--md-outline-variant)]">
                  <f.icon className="h-5 w-5" />
                </div>
                <h2 className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
                  {f.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--md-on-surface-variant)]">
                  {f.desc}
                </p>
              </div>
            ))}
          </div>

          {/* Pricing Card */}
          <div className="mx-auto mt-16 max-w-lg rounded-[12px] border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-7 sm:p-8 shadow-2xl">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-[var(--md-on-surface-variant)]">
                Plano Único Completo
              </p>
              <div className="mt-4 flex items-baseline justify-center gap-1.5">
                <span className="text-lg font-semibold text-[var(--md-primary)]">
                  R$
                </span>
                <span className="font-serif text-5xl font-bold text-[var(--md-primary)]">
                  49,99
                </span>
                <span className="text-sm text-[var(--md-on-surface-variant)]">
                  /mês
                </span>
              </div>
              <p className="mt-3 text-sm text-[var(--md-on-surface-variant)]">
                Teste grátis por{" "}
                <strong className="text-[var(--md-on-surface)]">14 dias</strong>.
                Pague com PIX ou Cartão somente após o teste.
              </p>
            </div>

            <ul className="mt-6 space-y-3 border-t border-[var(--md-outline-variant)] pt-6 text-sm text-[var(--md-on-surface)]">
              {[
                "Barbeiros e agendamentos ilimitados",
                "Subdomínio exclusivo da sua barbearia",
                "Integração com WhatsApp próprio (Evolution API ou Meta)",
                "Dashboard completo de faturamento, comissões e lucro",
                "Suporte direto pelo chat no painel administrativo",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-success)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <Link
              href="/cadastro"
              className="mt-8 flex min-h-[52px] w-full items-center justify-center rounded-lg bg-[#D97706] text-base font-bold text-[#1A1308] transition hover:bg-[#F59E0B]"
            >
              Começar meus 14 dias grátis
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--md-outline-variant)] bg-[var(--md-surface)] py-6 text-sm text-[var(--md-on-surface-variant)]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row">
          <p>
            © {new Date().getFullYear()} AgendaBarber — Plataforma para
            Barbearias
          </p>
          <div className="flex items-center gap-5">
            <Link
              href="/admin"
              className="inline-flex min-h-[48px] items-center hover:text-[var(--md-on-surface)]"
            >
              Painel da Barbearia
            </Link>
            <Link
              href="/super-admin"
              className="inline-flex min-h-[48px] items-center gap-1.5 hover:text-[var(--md-on-surface)]"
            >
              <ShieldCheck className="h-4 w-4" />
              Super Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
