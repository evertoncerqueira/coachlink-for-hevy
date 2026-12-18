# Deploy do CoachLink (Cloudflare Worker)

Estado verificado em 2026-12-18: `coachlink.evertonlima.net` já responde em
HTTPS válido pela Cloudflare, mas com um **Worker placeholder** ("Em construção"
na home, `/oauth/callback` = `not_implemented`, webhook aceita POST). O app
Python (`../app/`, `run.py`) não roda em Worker; este diretório é o port JS
equivalente (mesmas rotas, parser, preview aprovável, OAuth, webhook), com
sessão em cookie criptografado (Worker é stateless). Testes: `npm test` (5/5).

## O que só Everton / o Claude dele faz (tem acesso ao GitHub + Cloudflare)

1. **Subir este código** (`worker/`) no repositório que já alimenta o
   placeholder — ou criar repo novo e conectar via Workers Builds.
   Se o placeholder for outro Worker, ou renomeie `name` no `wrangler.toml`
   para o nome dele, ou mova o custom domain `coachlink.evertonlima.net`
   para este Worker e apague o placeholder.
2. **Confirmar os secrets no Worker** (Settings → Variables and Secrets, ou
   `wrangler secret put`):
   - `HEVY_CLIENT_SECRET` — o secret **rotacionado** do Developer Portal
     (o que vazou no chat não pode ser o que está valendo);
   - `COACHLINK_SESSION_SECRET` — string aleatória longa qualquer;
   - `HEVY_WEBHOOK_SECRET` — opcional, só se o portal fornecer um.
   ⚠️ Se o secret foi configurado no Worker placeholder e o deploy for em
   outro Worker, ele **não migra sozinho** — configurar de novo neste.
3. **Deploy**: `cd worker && npm i && npx wrangler deploy`
   (ou push na branch conectada, se Workers Builds estiver ligado).
4. **Conferir**: `curl https://coachlink.evertonlima.net/healthz`
   → `{"ok":true,"mock_mode":true,"oauth_ready":true}`.
   `oauth_ready:false` = secret não chegou neste Worker.
5. **Teste OAuth (Everton)**: abrir o site → "Conectar com o Hevy" →
   autorizar → volta pra home como conectado. Colar um treino do
   Antifofista → preview → aprovar (ainda em mock = dry-run, não escreve).
6. **Desligar o mock**: `COACHLINK_MOCK_MODE=0` no `wrangler.toml`/dashboard
   + redeploy. Repetir o passo 5: agora o catálogo vem do Hevy de verdade
   e aprovar cria a rotina na conta. Conferir a rotina no app Hevy.
7. **Pedir a review da integração** no Developer Portal (destrava >10 contas;
   necessário pro Community Choice) — quanto antes, melhor.

## Prompt pronto pro Claude do Everton

```
O CoachLink for Hevy está pronto em worker/ (Cloudflare Worker JS, testes
passando). O subdomínio coachlink.evertonlima.net hoje responde com um Worker
placeholder. Faça o deploy deste código substituindo o placeholder, mantendo
o custom domain. Garanta que os secrets HEVY_CLIENT_SECRET (rotacionado) e
COACHLINK_SESSION_SECRET estejam configurados NESTE Worker (secret de outro
Worker não migra). Não commite nenhum secret no GitHub. Depois do deploy,
confirme: GET /healthz retorna oauth_ready:true, e me diga o nome do Worker,
o repositório/branch usados e como faço deploy contínuo daqui pra frente.
Mantenha COACHLINK_MOCK_MODE=1 por enquanto.
```

## Notas
- Sessões/tokens vivem em cookie AES-GCM HttpOnly; nada de token no cliente
  em claro. Idempotência do webhook é por isolate (memória) — migrar pra KV
  quando o relatório pro coach entrar.
- O Python em `../app/` continua como referência/testes; a fonte de verdade
  do que roda em produção passa a ser este Worker.
