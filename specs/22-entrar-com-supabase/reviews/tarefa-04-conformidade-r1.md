# Parecer de Conformidade — Tarefa 4

**Veredito:** APONTAMENTOS

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA9: conectado, requisição ao `API_BASE_URL` leva `Authorization: Bearer <token do Supabase>` | atendido | `apps/web/src/app/core/auth/auth.interceptor.ts:11-22`; teste `auth.interceptor.spec.ts:52-58` e, com o `AuthService` real, `:116-133` |
| CA9: requisições para fora (ViaCEP, mapas) não levam o token | atendido | `auth.interceptor.ts:17-19,25-33`; testes `spec.ts:60-72` (também cobre endereços que só começam igual ao nosso, como `localhost:3000.evil.com`) |
| CA9: sem ninguém conectado, nenhuma requisição leva o token | atendido | `auth.interceptor.ts:13`; testes `spec.ts:74-77` e o sign-out em `:131-132` |
| Interceptor registrado no app | atendido | `apps/web/src/app/app.config.ts:22` (`withInterceptors([authInterceptor])`) |
| CA8 (confirmar com o estado real): o teste do guard continua passando com o `AuthService` novo | atendido | `auth.guards.spec.ts` não foi alterado no diff e passa |

Testes rodados: `auth.interceptor.spec.ts` e `auth.guards.spec.ts`, 2 arquivos e 10 testes, todos passando.

## Apontamentos
1. **Comportamento que a spec não pediu: o interceptor mantém um `Authorization` que a requisição já trouxe, em vez de pôr o token do Supabase.** — `apps/web/src/app/core/auth/auth.interceptor.ts:13` (`|| request.headers.has('Authorization')`), com teste próprio em `apps/web/src/app/core/auth/auth.interceptor.spec.ts:79-85`
   Critério violado: CA9, "quando o app fizer **qualquer** requisição ao nosso servidor de dados (`API_BASE_URL`), então ela leva o cabeçalho `Authorization: Bearer <token do Supabase>`". Escopo a mais conta como falha de conformidade.
   Evidência: o teste "should keep an Authorization the request already has" garante que uma requisição ao `API_BASE_URL` com alguém conectado sai com `Bearer outro`, e não com o token do Supabase. Hoje nenhum código de produção define `Authorization` (o grep só achou uma asserção em `trip.service.spec.ts:1293`), então nada quebra agora. Mesmo assim é uma regra nova, não prevista na spec nem no plano. Cabe ao usuário decidir na triagem se remove ou se registra a recusa com justificativa.
