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
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
              <Scissors className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white">
                AgendaBarber
              </span>
              <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-400">
                SaaS
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/b/navalha-e-brasa"
              className="hidden rounded-lg px-3 py-2 text-sm text-zinc-300 transition hover:bg-zinc-900 hover:text-white sm:inline-block"
            >
              Ver Demo
            </Link>
            <Link
              href="/admin"
              className="rounded-lg border border-zinc-800 px-3.5 py-2 text-sm font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-900"
            >
              Entrar
            </Link>
            <Link
              href="/cadastro"
              className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400"
            >
              Testar 14 dias grátis
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs font-semibold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            14 dias grátis — sem cartão de crédito para começar
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl md:text-6xl">
            Sua barbearia com{" "}
            <span className="text-amber-400">agendamento online</span> e
            WhatsApp próprio
          </h1>
          <p className="mt-6 text-base text-zinc-400 sm:text-lg">
            Crie a conta da sua barbearia em menos de 1 minuto, ganhe seu
            subdomínio exclusivo, controle agendamentos, barbeiros, comissões e
            lucro líquido em um só lugar.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/cadastro"
              className="w-full rounded-xl bg-amber-500 px-7 py-3.5 text-center text-base font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 sm:w-auto"
            >
              Criar minha barbearia grátis
            </Link>
            <Link
              href="/b/navalha-e-brasa"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 px-7 py-3.5 text-center text-base font-semibold text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-900 sm:w-auto"
            >
              Testar barbearia de exemplo
            </Link>
          </div>
        </div>

        {/* Features */}
        <div className="mt-20 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Globe,
              title: "Subdomínio Exclusivo",
              desc: "Cada barbearia ganha seu endereço único (suabarbearia.seudominio.com) pronto para divulgar na bio.",
            },
            {
              icon: MessageCircle,
              title: "WhatsApp Individual",
              desc: "Confirmação, reagendamento e cancelamento automático usando o número de WhatsApp da própria barbearia.",
            },
            {
              icon: Calendar,
              title: "Agenda Inteligente 24h",
              desc: "Horários por barbeiro, pausas, bloqueios de agenda e link de autoatendimento para o cliente.",
            },
            {
              icon: TrendingUp,
              title: "Dashboard Financeiro",
              desc: "Acompanhe faturamento bruto, custos, comissões por barbeiro e lucro líquido em tempo real.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6"
            >
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                {f.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Pricing */}
        <div className="mx-auto mt-20 max-w-lg rounded-3xl border border-amber-500/30 bg-gradient-to-b from-zinc-900 to-zinc-950 p-8 text-center shadow-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
            Plano Único Completo
          </p>
          <div className="mt-4 flex items-baseline justify-center gap-1">
            <span className="text-lg text-zinc-400">R$</span>
            <span className="text-5xl font-extrabold text-white">49,99</span>
            <span className="text-sm text-zinc-400">/mês</span>
          </div>
          <p className="mt-2 text-sm text-zinc-400">
            Teste grátis por <strong className="text-white">14 dias</strong>.
            Pague com PIX ou Cartão via Mercado Pago somente após o teste.
          </p>

          <ul className="mt-6 space-y-2.5 text-left text-sm text-zinc-300">
            {[
              "Barbeiros e agendamentos ilimitados",
              "Subdomínio exclusivo da sua barbearia",
              "Integração com WhatsApp próprio (Evolution API / Meta)",
              "Dashboard completo de faturamento, comissões e lucro",
              "Suporte direto pelo painel administrativo",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <Link
            href="/cadastro"
            className="mt-8 block w-full rounded-xl bg-amber-500 py-3.5 text-center text-base font-bold text-zinc-950 transition hover:bg-amber-400"
          >
            Começar meus 14 dias grátis
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-900 py-8 text-center text-xs text-zinc-500">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 sm:flex-row">
          <p>© {new Date().getFullYear()} AgendaBarber — Plataforma SaaS para Barbearias</p>
          <div className="flex items-center gap-4">
            <Link href="/admin" className="hover:text-zinc-300">
              Painel da Barbearia
            </Link>
            <Link
              href="/super-admin"
              className="inline-flex items-center gap-1 hover:text-zinc-300"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Super Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
