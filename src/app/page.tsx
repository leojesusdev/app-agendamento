import type { Metadata } from "next";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Globe,
  MessageCircle,
  Scissors,
  TrendingUp,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: "Corte Agendado — Agendamento Online para Barbearias pelo WhatsApp",
  description:
    "Receba agendamentos mesmo enquanto você corta. Agendamento online 24h, confirmação automática no WhatsApp e financeiro para barbearias. Teste grátis por 14 dias, sem cartão.",
};

const dores = [
  {
    titulo: "Cliente chamou e você estava cortando?",
    desc: "Ele não espera. Chama a barbearia do lado e agenda lá. Cada resposta demorada no WhatsApp é um horário que você perde.",
  },
  {
    titulo: "Horário vazio que podia estar vendido?",
    desc: "Sem link de agendamento, sua agenda só enche quando você tem tempo de responder. Com o Corte Agendado, o cliente agenda sozinho, a qualquer hora.",
  },
  {
    titulo: "Falta sem aviso e comissão no caderno?",
    desc: "Confirmação e lembrete automáticos reduzem a falta, e o financeiro calcula comissões e lucro sem planilha e sem conta na mão.",
  },
];

const passos = [
  {
    titulo: "Crie sua conta grátis",
    desc: "Cadastre sua barbearia e já entre no painel para configurar tudo.",
  },
  {
    titulo: "Monte sua agenda",
    desc: "Cadastre serviços, preços e barbeiros, defina os horários de cada um e conecte o WhatsApp da sua barbearia.",
  },
  {
    titulo: "Compartilhe seu link",
    desc: "Coloque o link próprio da sua barbearia na bio do Instagram e receba agendamentos enquanto você corta.",
  },
];

const perguntas = [
  {
    pergunta: "Preciso de cartão de crédito para testar?",
    resposta:
      "Não. Você testa por 14 dias sem cadastrar cartão. Só paga se decidir continuar depois do teste, no PIX ou no cartão.",
  },
  {
    pergunta: "Meu cliente precisa baixar algum aplicativo?",
    resposta:
      "Não. O cliente abre o link da sua barbearia, escolhe serviço, barbeiro e horário, e confirma. Sem instalar nada e sem criar conta.",
  },
  {
    pergunta: "Preciso trocar meu número de WhatsApp?",
    resposta:
      "Não. Você conecta o WhatsApp que sua barbearia já usa, e as confirmações, reagendamentos e cancelamentos saem do seu próprio número.",
  },
  {
    pergunta: "Funciona para barbearia com um barbeiro só?",
    resposta:
      "Funciona. O plano é único e completo: serve para quem trabalha sozinho e para barbearia com equipe, com barbeiros e agendamentos ilimitados.",
  },
  {
    pergunta: "Como conecto o WhatsApp da minha barbearia?",
    resposta:
      "Dentro do painel, você gera um QR code e escaneia com o WhatsApp da barbearia, igual a conectar o WhatsApp Web. Depois disso, confirmações e lembretes saem automaticamente do seu número.",
  },
  {
    pergunta: "Preciso de computador para usar?",
    resposta:
      "Não. O painel funciona no navegador do celular ou do computador, sem instalar programa. Você acompanha a agenda de onde estiver.",
  },
  {
    pergunta: "Como falo com o suporte?",
    resposta:
      "Durante o teste e na assinatura, o suporte é pelo chat dentro do painel administrativo, sem sair do sistema.",
  },
  {
    pergunta: "E se eu quiser cancelar?",
    resposta:
      "Você cancela quando quiser, sem fidelidade e sem multa. O teste é grátis justamente para você decidir com a agenda rodando, não no escuro.",
  },
];

export default function LandingPage() {
  return (
    <div id="topo" className="min-h-screen bg-[var(--md-bg)] text-[var(--md-on-surface)]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5 min-h-[48px] min-w-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--md-primary-container)] text-[var(--md-primary)] border border-[#D97706]/40 shrink-0">
              <Scissors className="h-5 w-5" />
            </div>
            <div className="truncate">
              <span className="font-serif text-lg sm:text-xl font-bold tracking-tight text-[var(--md-on-surface)]">
                Corte Agendado
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {[
              { href: "#como-funciona", label: "Como funciona" },
              { href: "#plano", label: "Plano" },
              { href: "#duvidas", label: "Dúvidas" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold text-[var(--md-on-surface-variant)] transition hover:bg-[var(--md-surface-container)] hover:text-[var(--md-on-surface)]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <nav className="flex items-center gap-1.5 sm:gap-2 shrink-0">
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
              <span className="sm:hidden">Testar grátis</span>
              <span className="hidden sm:inline">Testar 14 dias grátis</span>
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-lg border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--md-on-surface)]">
              <Sparkles className="h-4 w-4 text-[var(--md-primary)] shrink-0" />
              <span>14 dias grátis — sem cartão de crédito para começar</span>
            </div>

            <h1 className="font-serif text-4xl font-bold leading-tight tracking-tight text-[var(--md-on-surface)] sm:text-5xl md:text-6xl">
              Receba agendamentos mesmo enquanto você corta, sem parar para{" "}
              <span className="text-[var(--md-primary)]">
                responder WhatsApp
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--md-on-surface-variant)] sm:text-lg">
              O Corte Agendado recebe os agendamentos dos seus clientes 24
              horas, confirma e lembra pelo WhatsApp da sua barbearia e
              organiza agenda, barbeiros e financeiro em um painel só. Você
              corta. O sistema agenda.
            </p>

            <div className="mt-8 flex justify-center">
              <Link
                href="/cadastro"
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-lg bg-[#D97706] px-7 text-base font-bold text-[#1A1308] shadow-lg shadow-[#D97706]/15 transition hover:bg-[#F59E0B]"
              >
                Testar 14 dias grátis
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <p className="mt-4 text-sm text-[var(--md-on-surface-variant)]">
              Sem cartão de crédito ·{" "}
              <strong className="text-[var(--md-on-surface)]">
                R$ 49,99/mês
              </strong>{" "}
              depois do teste · Cancele quando quiser
            </p>
          </div>

          {/* Dores */}
          <div className="mt-16">
            <h2 className="text-center font-serif text-2xl font-bold text-[var(--md-on-surface)] sm:text-3xl">
              É isso que o Corte Agendado resolve
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {dores.map((dor) => (
                <div
                  key={dor.titulo}
                  className="rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-6"
                >
                  <h3 className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
                    {dor.titulo}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--md-on-surface-variant)]">
                    {dor.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Como funciona */}
          <div id="como-funciona" className="mt-16 scroll-mt-24">
            <h2 className="text-center font-serif text-2xl font-bold text-[var(--md-on-surface)] sm:text-3xl">
              Comece em 3 passos
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {passos.map((passo, indice) => (
                <div
                  key={passo.titulo}
                  className="rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-6"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--md-primary-container)] font-serif text-lg font-bold text-[var(--md-primary)] border border-[#D97706]/40">
                    {indice + 1}
                  </div>
                  <h3 className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
                    {passo.titulo}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--md-on-surface-variant)]">
                    {passo.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Features — Layered M3 Surface Cards */}
          <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Globe,
                title: "Seu link na bio do Instagram",
                desc: "Cada barbearia ganha link próprio e página pronta para o cliente agendar direto do Instagram, sem chamar no direct.",
              },
              {
                icon: MessageCircle,
                title: "Confirmação no seu WhatsApp",
                desc: "Confirmações, lembretes, reagendamentos e cancelamentos automáticos pelo WhatsApp da própria barbearia, para reduzir falta.",
              },
              {
                icon: Calendar,
                title: "Agenda que trabalha 24h",
                desc: "Turnos por barbeiro, pausas e bloqueios respeitados, e link para o cliente reagendar ou cancelar sem te interromper.",
              },
              {
                icon: TrendingUp,
                title: "Financeiro sem caderno",
                desc: "Faturamento, custos, comissões por barbeiro e lucro líquido calculados a cada lançamento, sem planilha.",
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
          <div id="plano" className="mx-auto mt-16 max-w-lg scroll-mt-24 rounded-[12px] border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-7 sm:p-8 shadow-2xl">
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
                Menos de{" "}
                <strong className="text-[var(--md-on-surface)]">
                  R$ 1,70 por dia
                </strong>{" "}
                para não perder cliente por demora no WhatsApp. Teste grátis
                por{" "}
                <strong className="text-[var(--md-on-surface)]">14 dias</strong>
                , sem cartão. Pague com PIX ou Cartão somente após o teste.
              </p>
            </div>

            <ul className="mt-6 space-y-3 border-t border-[var(--md-outline-variant)] pt-6 text-sm text-[var(--md-on-surface)]">
              {[
                "Barbeiros e agendamentos ilimitados",
                "Link próprio da sua barbearia para a bio do Instagram",
                "WhatsApp da sua barbearia conectado por QR code, sem trocar de número",
                "Painel completo de faturamento, comissões e lucro",
                "Suporte direto pelo chat no painel administrativo",
                "Sem fidelidade: cancele quando quiser",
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
              Testar 14 dias grátis
            </Link>
            <p className="mt-3 text-center text-xs text-[var(--md-on-surface-variant)]">
              Você só paga se decidir continuar depois do teste.
            </p>
          </div>

          {/* FAQ */}
          <div id="duvidas" className="mx-auto mt-16 max-w-3xl scroll-mt-24">
            <h2 className="text-center font-serif text-2xl font-bold text-[var(--md-on-surface)] sm:text-3xl">
              Perguntas frequentes
            </h2>
            <div className="mt-8 space-y-3">
              {perguntas.map((item) => (
                <details
                  key={item.pergunta}
                  className="rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-5 py-4"
                >
                  <summary className="cursor-pointer font-semibold text-[var(--md-on-surface)]">
                    {item.pergunta}
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--md-on-surface-variant)]">
                    {item.resposta}
                  </p>
                </details>
              ))}
            </div>
          </div>

          {/* CTA final */}
          <div className="mx-auto mt-16 max-w-3xl text-center">
            <h2 className="font-serif text-2xl font-bold text-[var(--md-on-surface)] sm:text-3xl">
              Teste por 14 dias. Se não fizer sentido, você não paga nada.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-[var(--md-on-surface-variant)]">
              Crie sua conta, compartilhe seu link e veja os agendamentos
              chegarem enquanto você trabalha. Depois do teste, R$ 49,99/mês,
              sem fidelidade.
            </p>
            <Link
              href="/cadastro"
              className="mt-7 inline-flex min-h-[52px] items-center justify-center gap-2 rounded-lg bg-[#D97706] px-7 text-base font-bold text-[#1A1308] shadow-lg shadow-[#D97706]/15 transition hover:bg-[#F59E0B]"
            >
              Testar 14 dias grátis
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--md-outline-variant)] bg-[var(--md-surface)] py-6 text-sm text-[var(--md-on-surface-variant)]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row">
          <p>
            © {new Date().getFullYear()} Corte Agendado — Léo Jesus Dev (
            <a
              href="https://wa.me/5571991213098"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--md-on-surface)]"
            >
              71 99121-3098
            </a>
            )
          </p>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link
              href="/cadastro"
              className="inline-flex min-h-[48px] items-center font-bold text-[var(--md-primary)] hover:text-[var(--md-on-surface)]"
            >
              Testar 14 dias grátis
            </Link>
            <Link
              href="/admin"
              className="inline-flex min-h-[48px] items-center hover:text-[var(--md-on-surface)]"
            >
              Entrar
            </Link>
            <a
              href="#topo"
              className="inline-flex min-h-[48px] items-center hover:text-[var(--md-on-surface)]"
            >
              Voltar ao topo
            </a>
            <Link
              href="/termos"
              className="inline-flex min-h-[48px] items-center hover:text-[var(--md-on-surface)]"
            >
              Termos de Uso
            </Link>
            <Link
              href="/privacidade"
              className="inline-flex min-h-[48px] items-center hover:text-[var(--md-on-surface)]"
            >
              Privacidade
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </footer>
    </div>
  );
}
