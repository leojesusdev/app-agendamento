import Link from "next/link";
import { ArrowLeft, Scissors } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--md-bg)] text-[var(--md-on-surface)] flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-8 text-center space-y-5 shadow-xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D97706]/15 border border-[#D97706]/40 text-[#D97706]">
          <Scissors className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-[#D97706]">
            Erro 404
          </p>
          <h1 className="font-serif text-2xl font-bold">
            Página não encontrada
          </h1>
          <p className="text-sm text-[var(--md-on-surface-variant)] leading-relaxed">
            O endereço que você tentou acessar não existe ou foi removido.
            Verifique o link ou volte para a página inicial.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#D97706] px-5 py-3 text-sm font-bold text-[#1A1308] hover:bg-[#F59E0B] transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}
