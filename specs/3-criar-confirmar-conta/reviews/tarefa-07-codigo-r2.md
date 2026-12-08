# Parecer de Código — Tarefa 7 (rodada 2)

**Veredito:** APROVADO

Não há apontamento bloqueante. Os 11 itens aceitos na r1 foram endereçados no diff, e o código resultante respeita `docs/architecture.md` (camadas, `@switch`, `input()`/`effect()` com cleanup, `inject()`, sinais, normalização de erro, sem HTTP fora da camada de dados) e o `plan.md`.

## Verificação dos 11 apontamentos aceitos na r1

| # | Item aceito | Situação — evidência |
| --- | --- | --- |
| 1 | Erro normalizado + retentativa, sem mapear falha de rede para link inválido | Resolvido. `auth.ts:32-45` normaliza `TimeoutError`/rede em `AuthError`; `auth.ts:101` aplica `catchError`; `confirm-email.ts:47-52` mostra `errorMessage()` e `status='error'`; `confirm-email.html:33-39` traz “Tentar novamente”. `'invalid'` só nasce da camada de dados (`mock-auth-data.ts:114,124,133`) ou de token vazio (`confirm-email.ts:39-41`). |
| 2 | Timeout 15 s / retomada | Resolvido. `auth.ts:30,95` (`timeout(15_000)`); testes em `auth.spec.ts:335-359` e `confirm-email.spec.ts:212-229`, com saída do `loading` e botão de retry. |
| 3 | Contratos em `auth.model.ts` | Resolvido. `auth.model.ts:38-43`; importado em `auth.ts:15`, `mock-auth-data.ts:6` e `confirm-email.ts:4`. |
| 4 | `effect()` sobre o token com cleanup | Resolvido. `confirm-email.ts:22-28`: lê `this.token()`, chama `startConfirmation` e registra `onCleanup` que cancela a inscrição; `startConfirmation` também desfaz a anterior (`:35-36`). |
| 5 | `@case idle` + `@default` | Resolvido. `confirm-email.html:5-7` e `:41-48`, com mensagem e retry no ramo desconhecido. |
| 6 | Integração real (componente + `AuthService` + `MockAuthData`; só HTTP/clock mockados) | Resolvido. `confirm-email.spec.ts:38-52` provê `provideHttpClient`, `provideHttpClientTesting` e `AUTH_CLOCK`; `:72-105` exige PATCH real e `authService.permissions()`. Nenhum mock de `AuthService` no teste da página. |
| 7 | Quatro estados parametrizados | Resolvido. `mock-auth-data.spec.ts:169-231`: `it.each` com ativo <24 h, desconhecido, exatamente 24 h e >24 h. |
| 8 | `detectChanges()` único no `render()` | Resolvido. `confirm-email.spec.ts:59-62`. Os `detectChanges()` posteriores (`:89`, `:122`, `:165`, `:192`, `:206`, `:220`, `:255`) occurrem após a resposta HTTP, necessários para renderizar o novo estado. |
| 9 | Asserções fortes, `toEqual` do PATCH, sem `PermissionMap` duplicado, prova “sem motorista” sólida | Resolvido. `confirm-email.spec.ts:83-86` e `mock-auth-data.spec.ts:217-220` comparam o corpo inteiro do PATCH; `:95-99` usa `satisfies AccountPermissions` importado de `core/auth/auth` (`confirm-email.spec.ts:5`); asserção redundante removida de `auth.spec.ts`. |
| 10 | Busca em uma passada, sem ramo morto | Resolvido. `mock-auth-data.ts:102-117`: único `for` com `find` e `break`; `if (!match)` é o único ramo de ausência. |
| 11 | TODO #22 do over-fetch e link `active` em conta confirmada não reescrever `emailConfirmedAt` | Resolvido. `mock-auth-data.ts:99-100` registra a limitação do json-server; `:127-129` devolve `already-confirmed` antes do PATCH; teste em `mock-auth-data.spec.ts:250-274`. |

## Apontamentos (bloqueiam)

Nenhum.

Verificações adicionais sem defeito: só `MockAuthData` acessa `HttpClient` (`mock-auth-data.ts:36,55,70,92,101,141`); `ConfirmEmail` usa apenas `AuthService` injetado (`confirm-email.ts:15`); a inscrição é cancelada no cleanup da troca de token e na destruição, sem vazamento (`confirm-email.ts:26,35`); o timeout cancela a requisição pendente, provado em `confirm-email.spec.ts:244`; os tipos da API pública são literais discriminados e `ConfirmationResult.account` é `null` para estados inválidos, sem expor conta (`mock-auth-data.ts:114,124,133`); escopo restrito aos arquivos previstos no plano, mais os artefatos de revisão r1.

## Sugestões (não bloqueiam)

- **`auth.ts:24` reexporta `ConfirmationResult`/`ConfirmationStatus` sem consumidor.** O grep mostra que todos os módulos já importam de `auth.model.ts`; a reexport mantém duas portas de entrada para o mesmo contrato. Removê-la fecha a indireção na migração TODO #22.
- **Duas normalizações de erro no mesmo Service**: `normalizeConfirmationError` (`auth.ts:32-45`) e o `catchError` inline de `signUp` (`auth.ts:160-167`). Um helper comum para `code`/`fieldErrors`, preservando a mensagem por operação, evita divergência futura; hoje não há prejuízo funcional.
- **`confirm-email.spec.ts:54-57` usa `verify({ ignoreCancelled: true })` para a suíte inteira.** Isso é necessário para timeout/troca de token, mas pode mascarar um cancelamento não intencional em outro caso. O teste `:231-244` já prova explicitamente o cancelamento desejado; vale manter a exceção documentada.
- **`confirm-email.spec.ts:10` fixa `baseUrl = 'http://localhost:3000'`**, duplicando o factory de `AUTH_API_URL` (`mock-auth-data.ts:17-20`). Injetar o token no TestBed tornaria o teste imune a mudança de URL; é o mesmo padrão já usado nos specs do adaptador.

## Observações fora do escopo deste diff

- `.vscode/` permanece não rastreado (`git status --porcelain`); não deve entrar no commit.
- O diff inclui os três artefatos de revisão da r1 (adicionados). São registro do processo, não código; não entram no juízo de arquitetura.
- `AUTH_API_URL` com `http://localhost:3000` fixo (`mock-auth-data.ts:17-20`) é pré-existente; a arquitetura pede URL configurável — candidata a Issue de manutenção.
- `signUp` segue sem limite de espera (`auth.ts:105-169`), pré-existente e reservado à Tarefa 10.
- `db.json` com `mockAuthAccounts: []` limita a validação manual do fluxo prevista no plano; pré-existente, não tocado aqui.

## Resultado dos comandos

- `npm run test:ci` (raiz): **11 arquivos de teste, 71 testes, todos aprovados** (Vitest 4.1.12, ~3,4 s).
- `npm run lint` e `npm run format:check`: **negados pela allowlist de shell desta sessão**, não executados — mesma lacuna registrada na r1. Sem evidência de violação na inspeção manual, mas a conferência automática deve ser feita antes do PR.
