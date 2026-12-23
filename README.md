# AgendaBarber — Plataforma SaaS Multi-Barbearias

Plataforma SaaS mobile-first para agendamento e gestão de múltiplas barbearias, com **subdomínio exclusivo por barbearia** (e fallback `/b/[slug]` para testes gratuitos na Vercel), **teste grátis de 14 dias**, **WhatsApp individual por barbearia**, painel administrativo financeiro e **Painel Super Admin**.

## Rotas Principais

- **`/`** — Landing Page do SaaS
- **`/cadastro`** — Criação de conta de nova barbearia (nome e subdomínio únicos + 14 dias grátis)
- **`/b/[slug]`** (ou **`[slug].seudominio.com`**) — Página pública de agendamento da barbearia
- **`/agendamento/[token]`** — Autoatendimento do cliente (reagendar ou cancelar)
- **`/admin`** — Painel administrativo da barbearia (agenda, barbeiros, serviços, financeiro, assinatura e suporte)
- **`/super-admin`** — Painel Super Admin da plataforma (gestão de todas as barbearias, prazos e chamados)
- **`/simulador`** — Simulador de WhatsApp para testes sem custo

## Deploy na Vercel + Neon PostgreSQL (Gratuito)

1. Conecte o repositório na **Vercel** e adicione o banco **Neon PostgreSQL** em **Storage → Create Database → Neon**.
2. Configure as variáveis de ambiente (veja `.env.example`):
   - `APP_URL`: URL do seu projeto na Vercel (ex: `https://seu-app.vercel.app`)
   - `AUTH_SECRET`: chave aleatória forte (32+ caracteres)
   - `PAYMENT_PROVIDER`: `"simulator"` (testes) ou `"mercadopago"`
   - `WHATSAPP_PROVIDER`: `"simulator"` (testes), `"evolution"` ou `"meta"`
   - `NEXT_PUBLIC_ROOT_DOMAIN`: deixe vazio para usar `/b/[slug]` na Vercel grátis, ou informe seu domínio raiz (ex: `agendabarber.com.br`) com DNS wildcard `*.agendabarber.com.br`.
3. Crie as tabelas e dados iniciais no Neon:
   ```bash
   npm run db:push
   npm run db:seed
   ```

## Acessos Padrão (após `db:seed`)

- **Super Admin (`/super-admin`):** `superadmin@agendabarber.com.br` / `super123`
- **Barbearia Demo (`/b/navalha-e-brasa` e `/admin`):** `admin@navalhaebrasa.com.br` / `admin123`
