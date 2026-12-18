# Deploy do CoachLink (Cloudflare Worker)

O Worker deste repositório usa `src/index.ts` como entrada e `wrangler.jsonc` como configuração. O domínio configurado é `coachlink.evertonlima.net`.

## Configuração necessária

Em Settings → Variables and Secrets do Worker, configure:

- `HEVY_CLIENT_ID` — ID público do app OAuth.
- `HEVY_CLIENT_SECRET` — Secret do app OAuth. Também é usado para validar a assinatura HMAC dos webhooks oficiais da Hevy.
- `COACHLINK_SESSION_SECRET` — segredo aleatório longo e independente para criptografar o cookie de sessão.
- `HEVY_REDIRECT_URI` — `https://coachlink.evertonlima.net/oauth/callback` (variável de texto; não é credencial).

Não crie `HEVY_WEBHOOK_SECRET`: a Hevy assina o corpo bruto com o próprio client secret e envia `Hevy-Signature: sha256=...`.

## Deploy

```bash
npm install
npx wrangler login
npm run deploy
```

Ou conecte o repositório ao Cloudflare Workers Builds, branch `master`, comando `npx wrangler deploy`.

## Modo seguro de teste

Mantenha `COACHLINK_MOCK_MODE=1` até validar OAuth e importação. Nesse modo, aprovar uma rotina mostra o payload, mas não grava no Hevy.

## Importação de planilhas

A versão atual aceita CSV/TSV de até 2 MB. No Excel/Google Sheets, exporte como CSV UTF-8. Cabeçalhos reconhecidos incluem Exercício/Nome, Séries, Repetições, Descanso, Observações e Treino/Divisão. Uma planilha com mais de uma divisão é recusada para evitar juntar treinos diferentes acidentalmente.

XLSX direto ainda não está habilitado: precisamos validar uma planilha real exportada pelo Antifofista antes de definir o mapeamento e adicionar um leitor de Excel. A interpretação estruturada não precisa de IA quando as colunas são identificáveis.

## Limitações conhecidas

- O webhook valida assinatura e reconhece `type`, `workoutId` e `userId`, mas ainda só confirma o recebimento. Buscar o treino e gerar relatório depende de persistir tokens OAuth por `userId`.
- A deduplicação atual do webhook usa memória do Worker e não é durável. Antes de produção, mover para Cloudflare D1 ou KV.
- Os tokens OAuth ainda estão na sessão criptografada do navegador; para multiusuário, migrar para armazenamento persistente no servidor e tratar rotação de refresh tokens de forma atômica.
