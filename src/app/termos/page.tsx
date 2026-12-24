import Link from "next/link";
import { ArrowLeft, FileText, Scissors } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata = {
  title: "Termos de Uso — Corte Agendado",
  description: "Termos de Uso da plataforma Corte Agendado.",
};

export default function TermosPage() {
  return (
    <div className="min-h-screen bg-[var(--md-bg)] text-[var(--md-on-surface)]">
      <header className="border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#D97706] text-[#1A1308]">
              <Scissors className="h-5 w-5" />
            </span>
            <span className="font-serif text-lg font-bold">Corte Agendado</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 space-y-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D97706]/15 text-[#D97706]">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold">
              Termos de Uso
            </h1>
            <p className="text-xs text-[var(--md-on-surface-variant)] mt-0.5">
              Última atualização: Dezembro de 2026
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-[var(--md-on-surface-variant)]">
          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
              1. Objeto da Plataforma
            </h2>
            <p>
              O <strong className="text-[var(--md-on-surface)]">Corte Agendado</strong> é uma
              plataforma SaaS de agendamento online, gestão de agenda, serviços,
              profissionais e comunicação via WhatsApp voltada a barbearias e seus clientes.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
              2. Responsabilidades da Barbearia (Contratante)
            </h2>
            <p>
              Cada barbearia cadastrada é responsável pela veracidade das informações
              publicadas em sua página (serviços, preços, horários de funcionamento,
              endereço e política de cancelamento), pela guarda de suas credenciais de
              acesso e pela conformidade no atendimento aos seus clientes.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
              3. Agendamentos, Cancelamentos e Reagendamentos
            </h2>
            <p>
              Os agendamentos realizados na página pública da barbearia seguem os horários,
              regras de antecedência mínima para cancelamento e disponibilidade configurados
              pelo respectivo estabelecimento. O link de gerenciamento enviado por WhatsApp é
              pessoal e intransferível.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
              4. Uso Adequado e Segurança
            </h2>
            <p>
              É proibido utilizar a plataforma para envio de spam, mensagens em massa não
              solicitadas, automações abusivas, tentativas de acesso não autorizado ou
              qualquer atividade ilícita. O descumprimento pode resultar na suspensão
              imediata da conta.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
              5. Planos, Teste Gratuito e Assinatura
            </h2>
            <p>
              Novas barbearias recebem período de teste gratuito conforme exibido no ato do
              cadastro. Após o teste, a continuidade do serviço depende da manutenção da
              assinatura ativa.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
              6. Privacidade e Proteção de Dados (LGPD)
            </h2>
            <p>
              O tratamento de dados pessoais segue integralmente a nossa{" "}
              <Link
                href="/privacidade"
                className="text-[#D97706] underline hover:text-[#F59E0B]"
              >
                Política de Privacidade
              </Link>{" "}
              e a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).
            </p>
          </section>
        </div>

        <div className="flex items-center justify-between pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-[var(--md-on-surface-variant)] hover:text-[#D97706]"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar para a página inicial
          </Link>
          <Link
            href="/privacidade"
            className="text-sm font-medium text-[#D97706] hover:underline"
          >
            Ver Política de Privacidade →
          </Link>
        </div>
      </main>
    </div>
  );
}
