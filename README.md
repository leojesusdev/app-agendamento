# AgendaBarber — Plataforma SaaS Multi-Barbearias

Plataforma SaaS mobile-first para agendamento e gestão de múltiplas barbearias, com **subdomínio exclusivo por barbearia** (e fallback `/b/[slug]`), **teste grátis de 14 dias**, **WhatsApp individual via QR Code (Evolution API)** ou Meta Cloud API, painel financeiro com tema claro/escuro e **Painel Super Admin**.

## Rotas Principais

- **`/`** — Landing Page do SaaS
- **`/cadastro`** — Criação de conta de nova barbearia (nome e subdomínio únicos + 14 dias grátis)
- **`/b/[slug]`** (ou **`[slug].seudominio.com.br`**) — Vitrine pública de agendamento da barbearia
- **`/agendamento/[token]`** — Autoatendimento do cliente (reagendar ou cancelar)
- **`/admin`** — Painel da barbearia (dashboard financeiro, agenda, barbeiros, serviços, conexão WhatsApp QR Code, assinatura e suporte)
- **`/super-admin`** — Painel Super Admin da plataforma (métricas, gestão/exclusão de barbearias e chat de suporte)
- **`/simulador`** — Simulador de WhatsApp para testes sem custo

---

## Opção 1 — Deploy Gratuito na Vercel + Neon PostgreSQL

1. Conecte o repositório na **Vercel** e adicione o banco **Neon PostgreSQL** em **Storage → Create Database → Neon**.
2. Configure as variáveis de ambiente (veja `.env.example`):
   - `APP_URL`: URL do seu projeto na Vercel
   - `AUTH_SECRET`: chave aleatória forte (32+ caracteres)
   - `PAYMENT_PROVIDER`: `"simulator"` (testes) ou `"mercadopago"`
   - `WHATSAPP_PROVIDER`: `"simulator"` (testes), `"evolution"` ou `"meta"`
   - `EVOLUTION_API_URL` e `EVOLUTION_API_KEY`: se apontar para uma Evolution API externa (ex: na Oracle Cloud)
   - `NEXT_PUBLIC_ROOT_DOMAIN`: vazio para usar `/b/[slug]`, ou seu domínio raiz (`seudominio.com.br`) com DNS wildcard `*.seudominio.com.br`.
3. O script de build (`scripts/build.mjs`) sincroniza automaticamente o schema Prisma e o seed no Neon.

---

## Opção 2 — Deploy Completo em VPS Hostinger com Coolify (Recomendado para Produção)

O projeto inclui [docker-compose.yml](docker-compose.yml) blindado para produção com **Next.js App + PostgreSQL 16 + Redis 7 + Evolution API v2** rodando em rede privada:

- **Sem portas públicas expostas** (`3000`, `8080`, `5432`, `6379` ficam 100% fechadas para a internet; apenas o proxy HTTPS do Coolify acessa o container `app`).
- **Evolution API privada** (comunicação interna `app ↔ evolution` via rede Docker, sem exposição direta na web).
- **Container `app` sem root (`USER node`)**, `no-new-privileges`, rotação de logs (`10m × 3`) e **sincronização automática do banco Prisma + Super Admin** na inicialização.

### Passo a passo (100% pelo navegador, compatível com tablet)

1. **Na Hostinger VPS:** escolha o template pronto **Ubuntu 24.04 with Coolify** (recomendado KVM 2 — 8 GB RAM).
2. **No Cloudflare (DNS):** adicione seu domínio e crie registros `A` apontando para o IP da VPS:
   - `@` → `IP_DA_VPS` (`seudominio.com.br`)
   - `*` → `IP_DA_VPS` (`*.seudominio.com.br`)
3. **No painel do Coolify:**
   - Clique em **New Resource → GitHub Repository** e selecione `leojesusdev/app-agendamento`.
   - Em **Build Pack**, selecione **Docker Compose**.
   - No serviço `app`, configure o domínio: `https://seudominio.com.br,https://*.seudominio.com.br` apontando para a porta interna `3000`.
   - Em **Environment Variables**, preencha as variáveis listadas em [.env.vps.example](.env.vps.example).
   - Clique em **Deploy** (a partir daí, todo `git push` atualiza a produção automaticamente).
4. **Conectar WhatsApp das barbearias:**
   No painel `/admin → Configurações → WhatsApp Individual`, selecione **Evolution API** e clique em **Conectar / Gerar QR Code**. O sistema cria a instância, configura o webhook interno automático e exibe o QR Code para o dono da barbearia escanear.

---

## Acessos Padrão (após `db:seed`)

- **Super Admin (`/super-admin`):** `superadmin@agendabarber.com.br` / `super123` *(altere em produção)*
- **Barbearia Demo (`/b/navalha-e-brasa` e `/admin`):** `admin@navalhaebrasa.com.br` / `admin123`
