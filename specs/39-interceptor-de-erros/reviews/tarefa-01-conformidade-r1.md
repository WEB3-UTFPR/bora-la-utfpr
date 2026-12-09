# Parecer de Conformidade: Issue #39 (manutenção, sem spec.md)

**Veredito:** APROVADO

Comparei com o escopo técnico da Issue #39 (o corpo da Issue no GitHub), porque esta tarefa não tem `spec.md`. Diff revisado: `git diff 6ecf796 --cached`, na branch `chore/interceptor-de-erros`. Testes: 4 arquivos, 24 testes, todos passando.

## Critérios verificados
| Critério (da Issue #39) | Situação | Onde |
| --- | --- | --- |
| `errorInterceptor` funcional (`HttpInterceptorFn`) registrado em `app.config.ts` junto do `authInterceptor` | atendido | `apps/web/src/app/core/api/error.interceptor.ts:12`, `apps/web/src/app/app.config.ts:23` |
| Status 0 ou 5xx em `API_BASE_URL` marca o estado central (signal) | atendido | `apps/web/src/app/core/api/error.interceptor.ts:25-27`, `apps/web/src/app/core/api/server-status.service.ts`; teste para 503 e para 0; teste que 404 não marca |
| `AppShell` mostra "Servidor indisponível no momento. Tente de novo em instantes." | atendido | `apps/web/src/app/shared/layout/app-shell/app-shell.html:6-10`; o teste confere o texto exato |
| Uma resposta bem-sucedida seguinte limpa o aviso | atendido | `apps/web/src/app/core/api/error.interceptor.ts:19-23`; teste "mark the server available again" |
| O erro continua sendo repassado (`throwError`) | atendido | `apps/web/src/app/core/api/error.interceptor.ts:28`; os testes conferem que o status chega a quem fez a chamada |
| ViaCEP fica fora do aviso (nem marca, nem limpa) | atendido | `apps/web/src/app/core/api/error.interceptor.ts:13-15`; teste "ignore outside APIs" |

## Apontamentos

Nenhum. A função `isOurApi` saiu de `auth.interceptor.ts` para `apps/web/src/app/core/api/is-our-api.ts`. É só uma mudança de lugar, o comportamento continua o mesmo, e foi feita para os dois interceptors usarem a mesma função. Não amplia o escopo.
