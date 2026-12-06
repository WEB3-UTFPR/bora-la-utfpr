<Parecer de Código — Tarefa 9>
**Veredito:** APROVADO

## Apontamentos (bloqueiam)
Nenhum apontamento bloqueante encontrado neste diff.

## Sugestões (não bloqueiam)
- **`effect()` escrevendo em signal de estado** — `apps/web/src/app/features/auth/sign-up/sign-up.ts:59-65`
  O `effect()` no construtor de `SignUp` observa `this.authService.lastDeliveryStatus()` e chama `this.errorMessage.set(null)` quando o status vira `'delivered'`. Pela orientação do `docs/architecture.md` (§2: "`effect()` fica restrito a efeitos colaterais, com limpeza de recursos, sem substituir estado derivado"), vale considerar em evolução futura derivar o estado exibido via `computed()` ou limpar `errorMessage` a partir de um evento/callback de reenvio, evitando escrita em signal dentro de `effect()`.

## Observações fora do escopo deste diff
- Em `apps/web/src/app/core/auth/auth.ts:282-320`, a montagem do estado e retorno de `failedResult` (`deliveryStatus: 'failed'`) aparece duplicada entre o branch de `simulateDeliveryFailure()` e o `catchError` de `sendConfirmationMessage` (estrutura pré-existente ao diff).

## Evidências verificadas
- **Arquitetura (`docs/architecture.md`):**
  - Camadas (§2.1 e §3): `SignUp` injeta apenas `AuthService` via `inject()`; `AuthService` delega persistência/reconciliação para `MockAuthData.registerOrReconcileAccount(...)` e normaliza erros com `code`, `message` em português e `fieldErrors`; `MockAuthData` encapsula `HttpClient`.
  - Padrões Angular 21 (§2): standalone sem `standalone: true`, `inject()`, Signals para estado, Reactive Forms tipados (`FormGroup<SignUpForm>`).
  - Tratamento de erro: `isAuthError` em `apps/web/src/app/core/auth/auth.ts:64-73` preserva `EMAIL_ALREADY_EXISTS` e `EMAIL_ALREADY_EXISTS_PENDING` sem engolir falhas.
  - Testes: `npm run test:ci` executado com sucesso — 11 arquivos de teste, 96 testes passando (96/96).
