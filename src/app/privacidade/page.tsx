import Link from "next/link";
import { ArrowLeft, Scissors, ShieldCheck } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata = {
  title: "Política de Privacidade — Corte Agendado",
  description:
    "Política de Privacidade e conformidade LGPD da plataforma Corte Agendado.",
};

export default function PrivacidadePage() {
  const supportEmail =
    process.env.SUPPORT_EMAIL?.trim() || "suporte@corteagendado.shop";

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
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold">
              Política de Privacidade (LGPD)
            </h1>
            <p className="text-xs text-[var(--md-on-surface-variant)] mt-0.5">
              Última atualização: Dezembro de 2026 • Lei nº 13.709/2018
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-[var(--md-on-surface-variant)]">
          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
              1. Quais dados coletamos
            </h2>
            <p>
              Coletamos apenas os dados estritamente necessários para a prestação do
              serviço (princípio da minimização):
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong className="text-[var(--md-on-surface)]">Clientes finais:</strong>{" "}
                nome, número de WhatsApp e informações do agendamento (serviço, profissional,
                data e horário).
              </li>
              <li>
                <strong className="text-[var(--md-on-surface)]">Barbearias:</strong> nome do
                estabelecimento, endereço, nome do responsável, e-mail de acesso, WhatsApp
                comercial e dados operacionais da agenda.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
              2. Finalidade e Base Legal (LGPD)
            </h2>
            <p>
              Os dados são tratados para execução de contrato e procedimentos preliminares
              relacionados ao agendamento (Art. 7º, V da LGPD), bem como para cumprimento
              de obrigações legais e prevenção a fraudes (Art. 7º, II e IX). O WhatsApp é
              utilizado exclusivamente para confirmações, lembretes e links de gestão do
              próprio agendamento em conversas individuais — nunca respondemos nem
              armazenamos mensagens de grupos.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
              3. Retenção, Segurança e Minimização
            </h2>
            <p>
              Senhas são armazenadas com hash criptográfico forte, tokens de agendamento
              têm validade curta e uso único (nunca exibidos em histórico ou logs), e o
              tráfego é protegido por HTTPS. Os registros de mensagens são mantidos apenas
              pelo prazo necessário para auditoria operacional do atendimento da barbearia.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-[var(--md-on-surface)]">
              4. Direitos do Titular e Canal de Contato
            </h2>
            <p>
              Você pode solicitar confirmação da existência de tratamento, acesso, correção
              ou eliminação dos seus dados pessoais a qualquer momento através da barbearia
              atendida ou pelo nosso canal de privacidade:{" "}
              <a
                href={`mailto:${supportEmail}`}
                className="text-[#D97706] underline hover:text-[#F59E0B]"
              >
                {supportEmail}
              </a>
              .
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
            href="/termos"
            className="text-sm font-medium text-[#D97706] hover:underline"
          >
            Ver Termos de Uso →
          </Link>
        </div>
      </main>
    </div>
  );
}
