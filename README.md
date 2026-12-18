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
4. Não é necessário comando de build para o placeholder atual.
5. Confirme que o projeto está usando o arquivo `wrangler.jsonc` deste repositório.

Cada push na branch `master` dispara um deploy.

## Secrets de produção

Configure no painel do Worker, em Settings > Variables and Secrets, como **Secret** (não como variável pública):

- `HEVY_CLIENT_ID`
- `HEVY_CLIENT_SECRET`
- `HEVY_REDIRECT_URI`
- `HEVY_WEBHOOK_SECRET`

Ou via Wrangler, individualmente:

```bash
npx wrangler secret put HEVY_CLIENT_ID
npx wrangler secret put HEVY_CLIENT_SECRET
npx wrangler secret put HEVY_REDIRECT_URI
npx wrangler secret put HEVY_WEBHOOK_SECRET
```

Valor esperado para `HEVY_REDIRECT_URI`:

```
https://coachlink.evertonlima.net/oauth/callback
```

Nunca coloque secrets em `wrangler.jsonc`, no código, em commits, issues ou logs.

## Estado do placeholder

- `GET /`: página “CoachLink for Hevy — em construção”.
- `GET /oauth/callback`: retorna HTTP 200 JSON de placeholder. Ainda não valida `state` nem troca o authorization code.
- `POST /hevy-webhook`: retorna HTTP 200 JSON de placeholder. Ainda não valida assinatura/segredo nem processa eventos.
- Demais caminhos/métodos: HTTP 404 JSON.

**Atenção:** os endpoints 200 servem apenas para testar domínio e roteamento. Não use o OAuth nem o webhook em produção até implementar validação de state, troca segura do code, verificação de autenticidade do webhook e proteção contra replay.

## Próximas etapas

1. Conectar o repositório ao Cloudflare Workers Builds.
2. Configurar o domínio personalizado e validar TLS.
3. Cadastrar os secrets de produção.
4. Implementar OAuth e verificação de webhook do Hevy.
