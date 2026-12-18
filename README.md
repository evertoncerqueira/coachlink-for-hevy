# CoachLink for Hevy

Aplicação web em desenvolvimento para o concurso Hevy Labs.

## Infraestrutura

- Runtime: Cloudflare Workers
- Deploy: Cloudflare Workers Builds (integração GitHub)
- Domínio: https://coachlink.evertonlima.net
- Repositório: https://github.com/evertoncerqueira/coachlink-for-hevy
- Branch de produção: `master`
- Entrada: `src/index.ts`

## Requisitos

- Node.js 24+
- npm
- Conta Cloudflare com Workers habilitado

## Desenvolvimento local

```bash
npm install
cp .env.example .dev.vars
# Preencha .dev.vars somente com valores de desenvolvimento, se necessário.
npm run dev
```

O arquivo `.dev.vars` é ignorado pelo Git. Nunca commite credenciais.

## Deploy manual

Autentique o Wrangler na conta Cloudflare e execute:

```bash
npx wrangler login
npm run deploy
```

O domínio personalizado configurado em `wrangler.jsonc` será associado ao Worker pela integração de domínio customizado do Cloudflare, desde que a zona `evertonlima.net` esteja ativa na mesma conta Cloudflare e o usuário tenha permissões suficientes.

## Deploy contínuo pelo GitHub

No Cloudflare Dashboard:

1. Acesse Workers & Pages e crie uma aplicação Worker conectada ao Git.
2. Selecione este repositório e a branch `master`.
3. Configure o comando de deploy como `npx wrangler deploy`.
4. Não é necessário comando de build (Worker zero-dependências).
5. Confirme que o projeto está usando o arquivo `wrangler.jsonc` deste repositório.

Cada push na branch `master` dispara um deploy.

## Secrets de produção

Configure no painel do Worker, em Settings > Variables and Secrets:

- `HEVY_CLIENT_ID`
- `HEVY_CLIENT_SECRET`
- `HEVY_REDIRECT_URI` (texto, não é credencial)
- `COACHLINK_SESSION_SECRET` (string aleatória longa, criptografa o cookie de sessão)

Ou via Wrangler, individualmente:

```bash
npx wrangler secret put HEVY_CLIENT_ID
npx wrangler secret put HEVY_CLIENT_SECRET
npx wrangler secret put HEVY_REDIRECT_URI
```

Valor esperado para `HEVY_REDIRECT_URI`:

```
https://coachlink.evertonlima.net/oauth/callback
```

Nunca coloque secrets em `wrangler.jsonc`, no código, em commits, issues ou logs.

## Estado atual (app v0.2, mock ligado)

- `GET /`: colar texto ou tabela Markdown copiada do WhatsApp/Antifofista; selecionar a semana e revisar a prévia antes de criar a rotina. Também aceita CSV/TSV (até 2 MB).
- `GET /auth/login`: inicia o OAuth do Hevy (state anti-CSRF).
- `GET /oauth/callback`: valida `state`, troca o code por tokens (refresh automático).
- `POST /preview` / `POST /approve`: estrutura o texto, casa exercícios com o
  catálogo (confiança + alternativas) e, aprovado, cria a rotina no Hevy.
- `GET /report?days=7|15|30`: consulta o histórico de treinos do Hevy e gera relatório copiável para o treinador, com frequência, séries, volume estimado e resumo por exercício. Não exige processamento por webhook.
- `GET /healthz`: `{"ok":true,"mock_mode":true,"oauth_ready":...}`.
- Sessão em cookie AES-GCM HttpOnly; token nunca vai pro cliente em claro.
- `COACHLINK_MOCK_MODE=1` (vars no `wrangler.jsonc`): dry-run — aprovar mostra
  o payload exato e **não escreve** no Hevy. Virar pra `0` + redeploy depois
  de testar o OAuth ponta a ponta. Detalhes em `DEPLOY.md`.
- Importação de tabelas: suporta tabela Markdown copiada do chat/WhatsApp com colunas Semana 1, Semana 2 etc.; CSV/TSV também é aceito. XLSX direto ainda não é suportado.
- Testes: `npm test` (inclui parser de planilha e webhook assinado).

## Próximas etapas

1. Testar OAuth + preview + approve (mock) na conta do Everton.
2. Desligar o mock e criar a primeira rotina real.
3. Pedir a review da integração no Developer Portal (destrava >10 contas).
4. Validar relatório com dados reais da conta e aprimorar comparação planejado × realizado.
