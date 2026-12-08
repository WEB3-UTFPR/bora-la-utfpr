# Parecer de Conformidade — Tarefa 7

**Veredito:** APROVADO

`npm run test:ci` (raiz, `workdir` do repositório): **11 arquivos de teste, 64 testes aprovados** (Vitest 4.1.12, build ok). A suíte anterior tinha 52 testes; os 12 novos/alterados desta tarefa executaram e passaram.

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA4 — link atual, não utilizado e emitido há menos de 24 h confirma o e-mail | atendido | `apps/web/src/app/core/auth/mock-auth-data.ts:99-141` (checagem `active` + expiração em `:123-126`; PATCH em `:133-137`); teste `mock-auth-data.spec.ts:151-184` |
| CA4 — permissões passam a considerar a confirmação (serviço/estado derivado) | atendido | `apps/web/src/app/core/auth/auth.ts:58-59`, `:65-73`; teste `auth.spec.ts:244-269` |
| CA4 — sem tornar a pessoa motorista automaticamente | atendido (prova indireta) | PATCH contém apenas `emailConfirmedAt` e `confirmationLinks` (`mock-auth-data.ts:133-137`); `auth.spec.ts:264-268`; `confirm-email.spec.ts:104-105` |
| CA10 — reabrir o link consumido exibe “E-mail já confirmado” | atendido | `confirm-email.html:15-23`; teste `confirm-email.spec.ts:108-123`; estado `used` → `already-confirmed` em `mock-auth-data.ts:115-117` |
| CA10 — reabertura sem alterar a conta nem emitir outro link | atendido | `mock-auth-data.spec.ts:186-202` (`expectNone` para PATCH e retorno do mesmo registro) |
| CA10 — token desconhecido não revela o estado de uma conta | atendido | `mock-auth-data.ts:106-113` retorna `{ status: 'invalid', account: null }`; `mock-auth-data.spec.ts:204-242`; UI genérica em `confirm-email.html:24-29`; `confirm-email.spec.ts:125-142` |
| CA9 — link expirado/desconhecido mantém a conta pendente | atendido | `mock-auth-data.ts:119-126` sem PATCH; `mock-auth-data.spec.ts:210-225`, `:228-242`; serviço mantém conta pendente (`auth.spec.ts:286-302`) |
| CA9 — orientação para solicitar outro link (operação fica na Tarefa 8) | atendido | `confirm-email.html:27`; `confirm-email.spec.ts:138`, `:151` |
| Limite exato de 24 h: exatamente 24 h e mais antigo inválidos; menos de 24 h válido | atendido | `mock-auth-data.ts:123-126` (`>=`); casos com relógio fixo em `2026-11-27T12:00Z` (`mock-auth-data.spec.ts:17`, `:141-142`, `:210-225`) |
| CA3 — regressão das permissões da conta pendente | atendido | `auth.ts:30-45` inalterado; `auth.spec.ts:181-227`; suíte verde |
| Escopo — sem reenvio, duplicação, timeout, login/sessão | atendido | diff restrito a `auth.*`, `mock-auth-data.*` e `confirm-email.*`; nenhuma operação de reenvio/sessão adicionada |

## Apontamentos bloqueantes

Nenhum.

## Sugestões (não bloqueantes)

1. **Teste da página mocka o `AuthService` inteiro e grava os sinais manualmente** — `confirm-email.spec.ts:85-89`. O teste de CA4 na página só prova que o template renderiza os sinais que o mock acabou de definir, não a corrente real página → `AuthService` → `MockAuthData`. A cobertura existe por composição (`auth.spec.ts:244-269` + `mock-auth-data.spec.ts:151-184`), mas o plano (linha 29) previa cenário de integração com componente, serviço e adaptador reais, substituindo só HTTP e relógio.
2. **Parametrização parcial** — o plano pede cenários parametrizados para os quatro estados; `mock-auth-data.spec.ts:204-242` usa `it.each` apenas para desconhecido/exato/mais antigo, e o ativo é um `it` isolado (`:151-184`). A cobertura dos quatro estados existe; apenas a forma diverge do texto do plano.
3. **Falha de rede na confirmação é apresentada como link inválido** — `confirm-email.ts:29` mapeia qualquer `error` para `invalid`, e `confirm-email.html:26-27` diz “inválido ou expirou / solicite outro link”. Uma falha de conexão pode induzir a pedir reenvio de um link que talvez ainda seja válido. Não há CA desta tarefa para falha na confirmação (timeout/resultado incerto é da Tarefa 10), então fica como observação de comportamento não previsto.
4. **Expiração avaliada por `expiresAt`, não por `issuedAt`** — `mock-auth-data.ts:123-126`. Como `sendConfirmationMessage` grava `expiresAt = issuedAt + 24 h` (`mock-auth-data.ts:75-77`), o resultado é equivalente e o limite exato está testado; apenas registro a diferença literal em relação a “emitido há 24 horas ou mais”.
5. **Prova de “sem tornar motorista” é indireta** — os testes usam as chaves de `permissions()` (`auth.spec.ts:264-268`) e a ausência do texto “Motorista” (`confirm-email.spec.ts:104-105`). O corpo do PATCH não é comparado por inteiro (`mock-auth-data.spec.ts:163-173`); o código, porém, envia somente `emailConfirmedAt` e `confirmationLinks` (`mock-auth-data.ts:133-137`). Um `toEqual` do corpo fecharia essa brecha.
6. **Token desconhecido ainda consulta a coleção inteira** — `mock-auth-data.ts:100` faz `GET /mockAuthAccounts` e filtra em memória. O contrato devolvido não revela estado (`account: null`), a UI é genérica e “garantias de segurança” estão fora de escopo na spec; ainda assim, quem inspecionar a resposta HTTP vê todos os registros. Próprio do substituto json-server, não bloqueante.
