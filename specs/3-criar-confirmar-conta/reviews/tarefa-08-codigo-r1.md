# Parecer de Código — Tarefa 8

**Veredito:** APROVADO

Diff revisado: `git diff 6041514a71cc5ead934f00e145234ee1e862261d`. `npm run test:ci`: **11 arquivos / 88 testes aprovados**. Nenhuma violação de camada, padrão de sintaxe, contrato de erro ou tipagem que bloqueie a entrega.

## Apontamentos (bloqueiam)

Nenhum.

Verificações que sustentam o veredito:

- `MockAuthData` continua sendo o único ponto com `HttpClient`; componentes consomem só `AuthService` (`auth.ts:129`, `mock-auth-data.ts:73-130`). Reenvio por token e por conta usam GET + **um único PATCH** com `confirmationLinks` e `lastMessage` no mesmo corpo (`mock-auth-data.ts:116-129`), com validade calculada pelo `AUTH_CLOCK` injetável a partir da emissão (`mock-auth-data.ts:104-106`).
- Falha simulada ocorre em `AuthService` **antes** de qualquer requisição (`auth.ts:130-136`), e `catchError` de transporte apenas normaliza o erro sem tocar em `currentAccount`/`lastDeliveryStatus` (`auth.ts:167`). Nenhuma criação de conta (`createAccount`/`createUser`) no caminho de reenvio; os testes negam explicitamente ambos (`auth.spec.ts:404-405`) e conferem o link antigo preservado (`auth.spec.ts:463-464`).
- Erros seguem `{code, message}` sem interpretação de formato externo pela interface; `role="alert"`/`role="status"`, `type="button"` e `[disabled]` presentes nos novos controles (`confirm-email.html:31-54`, `demo-mailbox.html:37-56`).
- Signals + `input()` + `@if`/`@switch`, `inject()`, `takeUntilDestroyed`/unsubscribe explícito, sem `*ngIf`, sem `standalone: true`, sem construtor com DI. Sem retry automático de gravação; timeout de 15 s coberto com relógio fake (`auth.spec.ts:514-537`).

## Sugestões (não bloqueiam)

- **`auth.ts:30-31` e `auth.ts:33-62`** — há dois limites idênticos (`CONFIRMATION_TIMEOUT_MS`, `RESEND_TIMEOUT_MS`) e dois normalizadores quase idênticos. Um único `OPERATION_TIMEOUT_MS` e um helper parametrizado pelo nome da operação evitariam divergência de prazo/mensagem numa manutenção futura.
- **`confirm-email.spec.ts:275-332`** — o título do teste afirma que o link anterior é recusado, mas a prova é indireta: o corpo do PATCH marca `superseded` (linha 297) e a recusa em si só é testada na camada de dados (`mock-auth-data.spec.ts`, caso parametrizado "a link superseded by a resend"). Uma rodada extra reabrindo `tok-active` após o reenvio fecharia o elo de integração.
- **`demo-mailbox.spec.ts:115-235`** — o mock de `AuthService` atualiza os signals manualmente nos `mockImplementation`, então esses testes provam a fiação do componente, não a transição de estado do serviço real. A integração real está bem coberta em `sign-up.spec.ts` e `confirm-email.spec.ts`; apenas não conte estes como prova isolada de CA11.
- **`demo-mailbox.html:39-50` e `confirm-email.html:32-43`** — botões nativos sem classe de estilo. É o padrão já usado no repo (`confirm-email.html:59`, `sign-up.html:121`), mas alinhar aos tokens/`p-button` evitaria aparência divergente do restante da UI.

Não foi possível executar `npm run lint` e `npm run format:check`: o harness negou permissão de shell para esses comandos (apenas `npm run test:ci` foi autorizado). A suíte compila templates e TypeScript sem erros.

## Observações fora do escopo deste diff

- `apps/web/src/app/features/auth/confirm-email/` não possui arquivo `.css` (situação pré-existente, prevista no plano da Tarefa 1). As novas classes `.resend-error` e `.confirmation-resend-sent` entram sem estilo próprio; candidata a Issue de manutenção.
- `resendConfirmationByToken` (`mock-auth-data.ts:81-101`) faz GET de todas as contas e filtra no navegador. O `// TODO #22` registra a migração para filtro no Supabase na E3; limitação conhecida do MVP, fora do escopo desta tarefa.
- `.vscode/` aparece como untracked no `git status` e não participa do diff — provável configuração local de IDE, não revisada.
