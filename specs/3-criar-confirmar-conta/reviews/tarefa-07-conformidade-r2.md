# Parecer de Conformidade — Tarefa 7 (r2)

**Veredito:** APROVADO

`npm run test:ci` (raiz, `workdir` do repositório): **11 arquivos de teste, 71 testes aprovados** (Vitest 4.1.12; eram 64 na r1, +7 cenários desta revisão). `npm run lint` e `npm run format:check` foram negados pela allowlist de shell desta sessão e não foram executados; não são critérios de aceite e não alteram o veredito.

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA4 — link atual, não usado e emitido há menos de 24 h confirma o e-mail (spec:33) | atendido | `apps/web/src/app/core/auth/mock-auth-data.ts:98-148` (busca `:101-117`, validade `:131-134`, PATCH `:141-146`); `auth.ts:93-103`; teste parametrizado `mock-auth-data.spec.ts:169-231`; integração real `confirm-email.spec.ts:72-105` |
| CA4 — permissões passam a considerar a confirmação | atendido | `auth.ts:86-87`, `:58-73`; `auth.spec.ts:246-266`; `confirm-email.spec.ts:95-104` (painel renderizado) |
| CA4 — sem tornar a pessoa motorista automaticamente | atendido | corpo do PATCH comparado por inteiro com `toEqual` em `mock-auth-data.spec.ts:217-220` e `confirm-email.spec.ts:83-86`; código grava só `emailConfirmedAt`/`confirmationLinks` em `mock-auth-data.ts:141-145`; `auth.spec.ts:261-265` |
| CA10 — reabrir link consumido exibe “E-mail já confirmado” sem alterar a conta nem emitir link (spec:39) | atendido | `mock-auth-data.ts:119-121`; `confirm-email.html:18-25`; `confirm-email.spec.ts:107-133`; `mock-auth-data.spec.ts:233-248` (`expectNone` para PATCH) |
| CA10 — link `active` em conta já confirmada não reescreve `emailConfirmedAt` | atendido | `mock-auth-data.ts:127-129`; `mock-auth-data.spec.ts:250-274` (`expectNone` para PATCH e retorno do mesmo registro) |
| CA10 — token desconhecido não revela estado de conta | atendido | `mock-auth-data.ts:113-115` (`account: null`); `auth.ts:96-100` não altera o estado; UI genérica em `confirm-email.html:27-31`; `confirm-email.spec.ts:135-184` (sem e-mail nem painel de permissões no DOM) |
| CA9 — link inválido, desconhecido ou com 24 h ou mais mantém a conta pendente e orienta novo link (spec:38) | atendido | `mock-auth-data.ts:113-115`, `:123-125`, `:131-134` (sem PATCH); orientação em `confirm-email.html:27-31`; `confirm-email.spec.ts:135-184`; `auth.spec.ts:283-299` |
| Limite exato de 24 h (menos de 24 h válido; exatamente 24 h e mais antigo inválidos) | atendido | comparação `>=` em `mock-auth-data.ts:131-134`; relógio fixo em `mock-auth-data.spec.ts:17`, `:169-200` e `confirm-email.spec.ts:11`, `:141-156` |
| CA3 — regressão das permissões da conta pendente (spec:32) | atendido | `auth.ts:58-73` preservado; `auth.spec.ts:188-229`; suíte verde |
| Escopo — sem reenvio, duplicação, login ou sessão nesta tarefa | atendido | reenvio permanece na Tarefa 8; over-fetch registrado com `// TODO #22` em `mock-auth-data.ts:99-100`; diff restrito aos arquivos da tarefa e aos artefatos de revisão |

## Verificação dos apontamentos aceitos na r1

| # (decisões r1) | Situação | Evidência |
| --- | --- | --- |
| 1 — falha de rede não pode virar “link inválido”; erro normalizado e retentativa | atendido | `auth.ts:32-45`, `:101` (`NETWORK_ERROR`/`TIMEOUT` com mensagem em português); `confirm-email.ts:45-53` mostra `errorMessage()` e botão em `confirm-email.html:33-40`; `auth.spec.ts:312-333`; `confirm-email.spec.ts:186-210` |
| 2 — limite de 15 s com retomada | atendido | `auth.ts:30`, `:95`; `auth.spec.ts:335-359` (14 999 ms sem erro, 15 000 ms com `TIMEOUT`, sem retry automático); `confirm-email.spec.ts:212-229` (saí do “Confirmando...” com botão de tentar novamente) |
| 3 — contratos em `auth.model.ts` | atendido | definições em `auth.model.ts:38-43`; consumo em `mock-auth-data.ts:4-10`, `confirm-email.ts:4`, `auth.spec.ts:5-12`, `mock-auth-data.spec.ts:5-11` (reexport em `auth.ts:24` é apenas alias) |
| 4 — `effect()` reagindo à mudança de token | atendido | `confirm-email.ts:22-28`; `confirm-email.spec.ts:231-260` (requisição antiga cancelada, novo token confirmado) |
| 5 — `@case idle` e `@default` | atendido | `confirm-email.html:5-7` e `:41-48` |
| 6 — componente com `AuthService` + `MockAuthData` reais, substituindo só HTTP/relógio | atendido | `confirm-email.spec.ts:38-52` fornece `provideHttpClient()`, `provideHttpClientTesting()` e `AUTH_CLOCK`; nenhum mock de `AuthService`; `flushConfirmation` em `:64-70` exige o PATCH real |
| 7 — quatro estados parametrizados | atendido | `mock-auth-data.spec.ts:169-202` (`it.each` com ativo, desconhecido, exatamente 24 h e mais antigo) |
| 8 — `detectChanges()` único no `render()` | atendido | `confirm-email.spec.ts:59-62`; os demais `detectChanges()` ocorrem após a resposta HTTP (`:89`, `:122`, `:165`, …) |
| 9 — asserções fortes, `toEqual` no PATCH, sem `PermissionMap` duplicado | atendido | `mock-auth-data.spec.ts:217-220`, `confirm-email.spec.ts:83-86`, `:95-99`; `confirm-email.spec.ts:5` importa `AccountPermissions` de `core/auth/auth`; redundância `Object.keys` removida |
| 10 — busca em uma passada, sem ramo morto | atendido | `mock-auth-data.ts:103-117` (`for` com `find` e `break`; `if (!match)` em `:113` é o caso legítimo de token inexistente) |
| 11 — over-fetch com TODO #22 e `active` em conta confirmada sem reescrita | atendido | `mock-auth-data.ts:99-100` e `:127-129`; testes em `mock-auth-data.spec.ts:250-274` |

## Apontamentos bloqueantes

Nenhum.

## Sugestões (não bloqueantes)

1. **`retry()` após timeout não é exercitado até o sucesso** — `confirm-email.spec.ts:212-229` só afirma que o botão aparece; o ciclo clique → confirmação é provado para falha de rede em `:186-210`. Como ambos usam o mesmo `retry()` (`confirm-email.ts:30-32`), a cobertura é suficiente, mas um `it` de timeout → retry → `confirmation-success` fecharia a última lacuna.
2. **Caso ativo isolado no teste de componente** — `confirm-email.spec.ts:72-105`; a parametrização completa dos quatro estados está em `mock-auth-data.spec.ts:169-202`. Atende ao plano, mas o nível de integração ainda trata o ativo separadamente.
3. **Validade calculada por `expiresAt`, não por `issuedAt`** — `mock-auth-data.ts:131-134`. É equivalente para links gerados aqui, pois `sendConfirmationMessage` grava `expiresAt = issuedAt + 24 h` (`:73-84`); apenas não cobre um registro manipulado manualmente.
