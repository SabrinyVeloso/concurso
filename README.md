# SETEC Study

Plataforma pessoal para organizar a preparação para o concurso da SETEC Campinas — Agente de Suporte Técnico. Os indicadores são calculados somente a partir dos dados registrados pela pessoa autenticada; não há questões ou estatísticas de demonstração.

## Arquitetura

- Frontend React, TypeScript, Vite e React Router.
- API REST Node.js/TypeScript em `api/`, executada como Vercel Function em produção e como servidor local durante o desenvolvimento.
- Prisma ORM 7.10.1 com `@prisma/adapter-mariadb` 7.10.1; o provider Prisma `mysql` atende MySQL e MariaDB.
- Banco local XAMPP MariaDB no schema `setec_study`; em produção, use um serviço externo compatível com MySQL/MariaDB e acessível pela Vercel.
- O navegador conversa somente com a API de mesma origem. A URL do banco e credenciais SMTP são exclusivamente server-side.

Não use Supabase nem PostgreSQL nesta aplicação.

## Requisitos

- Node.js 20.19+, 22.12+ ou 24+ e npm.
- MySQL 5.6+ ou MariaDB 10.0+.
- Para desenvolvimento neste projeto: XAMPP com o módulo MySQL/MariaDB em execução e o schema `setec_study`.

## Configuração local

1. Instale as dependências:

   ```sh
   npm install
   ```

2. No XAMPP, inicie MySQL e confirme que `setec_study` existe. Se necessário, crie somente o schema (não apague um schema existente):

   ```sql
   CREATE DATABASE IF NOT EXISTS setec_study
     CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

3. Crie o arquivo local de ambiente:

   ```powershell
   Copy-Item .env.example .env
   ```

   O exemplo usa o root sem senha padrão do XAMPP e deve ser usado somente no desenvolvimento local. Se o root do seu XAMPP tiver senha, ajuste `DATABASE_URL`; codifique caracteres especiais da URL. Nunca publique um banco com credenciais root ou sem senha.

4. Aplique migrations e cadastre os 100 conteúdos do edital:

   ```sh
   npm run db:deploy
   npm run db:seed
   ```

   Para desenvolvimento de schema, use `npm run db:migrate -- --name nome_da_mudanca`. `npm run db:setup` aplica migrations de desenvolvimento e executa o seed.

5. Inicie a API e o frontend em terminais separados:

   ```sh
   npm run dev:api
   npm run dev
   ```

   O Vite encaminha `/api` para `http://127.0.0.1:3001`. A API `/api/health` verifica a conexão real com o MariaDB.

### Conta de banco local

O exemplo usa a conta root padrão do XAMPP para simplificar o primeiro uso local. Para qualquer ambiente compartilhado, crie uma conta dedicada com privilégios limitados ao schema `setec_study`, use uma senha forte e configure-a em `DATABASE_URL`. As migrations precisam de privilégios de DDL no schema; a aplicação não precisa de acesso a outros schemas.

## Autenticação, dados e recuperação

- Senhas são armazenadas com bcrypt; tokens de sessão aleatórios ficam em cookies `HttpOnly`, `SameSite=Lax` e `Secure` em produção.
- O backend deriva o usuário da sessão e inclui seu identificador em todas as consultas; nenhum endpoint aceita `user_id` do navegador como autoridade.
- Requisições de escrita usam JSON, validação Zod e escopo do usuário. Tentativas de login são limitadas. Uma conta só pode ter uma sessão de cronômetro aberta.
- A redefinição de senha exige SMTP configurado. Preencha `APP_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` e `SMTP_FROM`. Sem SMTP, o endpoint informa que a recuperação não está configurada.
- O backup JSON inclui perfil, progresso, atividades, sessões finalizadas e resultados de questões. O limite é 4 MB; sessões em andamento não são exportadas.
- `npm run db:seed` é idempotente e mantém o catálogo alinhado a `src/data/syllabus.ts`.

## Variáveis de ambiente

| Nome | Uso |
|---|---|
| `DATABASE_URL` | Conexão MySQL/MariaDB server-side |
| `DATABASE_SSL` | Use `true` para exigir TLS com certificado validado no banco externo |
| `APP_URL` | Origem pública usada nos links de redefinição |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Entrega de e-mails de recuperação |
| `API_PORT` | Porta opcional do servidor local (padrão `3001`) |

O arquivo `.env` local é ignorado pelo Git. Nunca use prefixo `VITE_` em credenciais.

## Banco e comandos

- Schema Prisma: `prisma/schema.prisma`.
- Migrations versionadas: `prisma/migrations/`.
- Seed do currículo: `prisma/seed.ts`.
- Cliente Prisma gerado em `server/generated/prisma/` durante build e ignorado pelo Git.

```sh
npm run db:generate
npm run db:migrate -- --name nome_da_mudanca
npm run db:deploy
npm run db:seed
npm run typecheck
npm test
npm run build
```

O schema existente é preservado. Não use `prisma migrate reset` em um banco com dados.

## Publicação na Vercel

1. Configure o projeto para build `npm run build` e diretório estático `dist`.
2. Configure `DATABASE_URL` com um serviço MySQL/MariaDB externo alcançável pela Vercel. Um banco no XAMPP do computador local não é um destino de produção.
3. Configure `DATABASE_SSL=true` quando o provedor exigir TLS, além de `APP_URL` com HTTPS e as variáveis SMTP se a recuperação de senha for necessária.
4. Execute `npm run db:deploy` contra o banco de produção antes de liberar a aplicação. Execute `npm run db:seed` para publicar o catálogo de tópicos.
5. A Vercel publica a função Node em `api/[...path].ts`; `vercel.json` mantém as rotas do React Router funcionando em acesso direto e recarga.

Use credenciais de produção separadas, restritas ao schema da aplicação e armazenadas somente nas variáveis server-side da Vercel.

## Rotas

- `/` — Início
- `/cronograma` — Cronograma
- `/conteudos` — Conteúdos
- `/estatisticas` — Estatísticas
- `/configuracoes` — Configurações
