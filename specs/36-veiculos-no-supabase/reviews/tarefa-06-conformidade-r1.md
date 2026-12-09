# Parecer de Conformidade — Tarefa 6

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA8: quando a internet cai, aparece "Você está sem conexão" | atendido | `apps/web/src/app/shared/layout/app-shell/app-shell.html:3-5`, `apps/web/src/app/core/connectivity/connectivity.service.ts:18-21` |
| CA8: o aviso some sozinho quando a internet volta | atendido | `connectivity.service.ts:18,20`. Teste em `app-shell.spec.ts` "should hide the notice when the window fires online" |
| CA8: "quando eu estiver usando o app", ou seja, em qualquer tela | atendido | `apps/web/src/app/app.routes.ts:6-9`: todas as rotas são filhas de `AppShell` |
| Fora de escopo: "o CA8 é só o aviso" (sem cache offline) | atendido | O diff só adiciona o sinal de conectividade e o aviso. Não há cache nem fila. |

Testes: os 2 arquivos e os 14 testes passaram com o comando informado. Os testes do `AppShell` disparam os eventos reais `offline` e `online` no `window` e conferem o texto renderizado. Não há mock do serviço, então eles provam o que a tarefa pede no "teste primeiro".

## Apontamentos

