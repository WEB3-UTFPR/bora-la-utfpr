# Parecer de Conformidade — Tarefa 8

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA10: a conta criada pela US01 entra com a mesma senha | atendido | apps/web/src/app/core/auth/auth.spec.ts, describe "US02 — Do cadastro à entrada, ponta a ponta", it "should let the account created by sign-up enter with the same password (CA10)" |
| CA10: a entrada compara resumos, então outra senha é recusada com INVALID_CREDENTIALS e nenhuma sessão é gravada | atendido | mesmo describe, it "should refuse another password ... (CA10)" |
| CA10: a senha não fica no perfil (`users`) nem em texto claro na conta (existe `passwordHash` diferente da senha) | atendido | mesmo describe, it "should keep the password out of the profile ..." |
| CA10: a sessão do navegador não contém a senha (guarda só `{accountId, userId}`, sem resumo nem sal) | atendido | mesmo describe, it "should store neither the password nor its digest or salt ..." |
| CA2: com "lembrar", fechar e reabrir o app (novo injector + `restoreSession()`) mantém a pessoa conectada | atendido | mesmo describe, it "...with \"remember me\" (CA2)" |
| CA3: sem "lembrar", fechar e reabrir o app deixa a pessoa desconectada e não grava nada no `localStorage` | atendido | mesmo describe, it "...without \"remember me\" (CA3)" |
| CA3: sem "lembrar", recarregar com a aba aberta mantém a pessoa conectada | atendido | mesmo describe, it "should keep the person connected when the tab reloads ..." |

## Observações (nenhuma bloqueia)
- O diff tem só testes, em um único arquivo (`apps/web/src/app/core/auth/auth.spec.ts`, +188 linhas). Não há código de produção nele, e nada foi implementado além do que a spec pede.
- Os testes não usam dublê de `MockAuthData`. Passam pelo `AuthService` com o `MockAuthData` real e o `HttpTestingController`. A senha passa pelo resumo real da Web Crypto, e os corpos de POST e PATCH do cadastro são capturados e devolvidos na entrada. Assim, a prova não fica num "mock que testa o mock".
- "Reabrir o app" é simulado com `TestBed.resetTestingModule()`, que cria um injector novo, seguido de `restoreSession()`, o mesmo que roda no `provideAppInitializer` em `apps/web/src/app/app.config.ts:24`. "Fechar o navegador" é simulado apagando o `sessionStorage`. O `afterEach` externo limpa as duas gavetas entre os testes.
- O plano cita `app.spec.ts` ou `auth.spec.ts`. Usar só o `auth.spec.ts` está dentro do texto da tarefa.

## Execução
- `npm run test:ci`: 33 arquivos e 471 testes, todos passando.
- `npx ng lint` (apps/web): "All files pass linting."

## Apontamentos

