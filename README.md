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

## Opção 2 — Deploy Completo em VPS (Hostinger ou Oracle Cloud Free Tier)

O projeto já inclui [docker-compose.yml](docker-compose.yml) com **Next.js App + PostgreSQL 16 + Redis 7 + Evolution API v2** prontos para rodar juntos.

### Passo a passo na VPS (Ubuntu 24.04)

1. **Instale o Docker (ou Coolify):**
   ```bash
   curl -fsSL https://get.docker.com | sh
   ```
   *(Opcional — para gerenciar tudo pelo navegador do tablet com deploy automático do GitHub, instale o **Coolify**: `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash`)*

2. **Clone o repositório e configure o `.env`:**
   ```bash
   git clone https://github.com/leojesusdev/app-agendamento.git
   cd app-agendamento
   cp .env.vps.example .env
   nano .env
   ```

3. **Suba toda a pilha:**
   ```bash
   docker compose up -d --build
   ```
   - Aplicação Next.js: porta `3000`
   - Evolution API v2: porta `8080`

4. **DNS Wildcard (para subdomínios automáticos):**
   No seu provedor de domínio, crie registros `A` apontando para o IP da VPS:
   - `@` → `IP_DA_VPS` (`seudominio.com.br`)
   - `*` → `IP_DA_VPS` (`*.seudominio.com.br`)
   - `evo` → `IP_DA_VPS` (`evo.seudominio.com.br`, se quiser expor a Evolution API)

5. **Conectar WhatsApp das barbearias:**
   No painel `/admin → Configurações → WhatsApp Individual`, selecione **Evolution API** e clique em **Conectar / Gerar QR Code**. O sistema cria a instância, configura o webhook automático e exibe o QR Code para o dono da barbearia escanear.

---

## Acessos Padrão (após `db:seed`)

- **Super Admin (`/super-admin`):** `superadmin@agendabarber.com.br` / `super123` *(altere em produção)*
- **Barbearia Demo (`/b/navalha-e-brasa` e `/admin`):** `admin@navalhaebrasa.com.br` / `admin123`
