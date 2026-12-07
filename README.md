# Barbearia Navalha & Brasa — Plataforma de Agendamento

> *Tradição no fio, precisão no corte.*  
> Rua das Acácias, nº 412, Loja 02 — Jardim Imperial

Aplicação web mobile-first para agendamentos da **Barbearia Navalha & Brasa**, integrada ao fluxo de WhatsApp, com cancelamento/reagendamento pelo cliente, painel administrativo com Dashboard de negócios (Faturamento Bruto e Lucro Líquido), assinatura mensal via Mercado Pago (com 5 dias de carência) e central de suporte.

## Deploy na Vercel + Neon PostgreSQL (Passo a Passo)

1. **Subir no GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Versão inicial Navalha & Brasa"
   git branch -M main
   git remote add origin https://github.com/SEU_USUARIO/app-agendamento.git
   git push -u origin main
   ```

2. **Importar na Vercel e conectar o Neon:**
   - Acesse [vercel.com](https://vercel.com), clique em **Add New → Project** e importe o repositório.
   - No projeto criado, abra a aba **Storage → Create Database → Neon (Postgres)** e clique em **Connect to Project**. A variável `DATABASE_URL` será criada automaticamente.

3. **Configurar Variáveis de Ambiente na Vercel (`Settings → Environment Variables`):**
   - `APP_URL`: URL do seu projeto na Vercel (ex: `https://navalha-e-brasa.vercel.app`)
   - `AUTH_SECRET`: chave aleatória forte (32+ caracteres)
   - `WHATSAPP_PROVIDER`: `"simulator"` (para testes), `"evolution"` ou `"meta"`
   - `PAYMENT_PROVIDER`: `"simulator"` (para testes) ou `"mercadopago"`
   - `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_PUBLIC_KEY` (quando usar Mercado Pago real)
   - `SUPPORT_WHATSAPP` e `SUPPORT_EMAIL`

4. **Criar tabelas e dados iniciais no Neon (rodar 1 única vez):**
   - Copie a `DATABASE_URL` do Neon para o seu `.env` local e execute:
     ```bash
     npm run db:push
     npm run db:seed
     ```

5. **Webhooks em Produção:**
   - **Mercado Pago:** `https://SEU_DOMINIO/api/webhooks/mercadopago`
   - **WhatsApp (Evolution API ou Meta):** `https://SEU_DOMINIO/api/whatsapp/webhook`

## Deploy Futuro em VPS via Docker (Múltiplas Instâncias)

O projeto já inclui [Dockerfile](Dockerfile) e `.dockerignore`. Para cada nova barbearia na VPS, basta subir um container apontando para um banco PostgreSQL dedicado via `DATABASE_URL` e `APP_URL`:

```bash
docker build -t navalha-e-brasa .
docker run -d -p 3001:3000 --env-file .env.barbearia1 navalha-e-brasa
```

## Acesso Padrão do Painel Admin (`/admin`)

- **E-mail:** `admin@navalhaebrasa.com.br`
- **Senha:** `admin123` *(altere antes de divulgar em produção)*
