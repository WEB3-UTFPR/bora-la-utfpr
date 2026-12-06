# Parecer de Conformidade — Tarefa 2

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA8 (serviço): pedido `pending` ou `awaiting-confirmation` aparece como "Encerrado: a viagem já saiu" (`expired`) quando chega a hora da saída. Vale exatamente na hora e depois dela (`<=`). Não grava nada | atendido | `apps/web/src/app/core/rides/ride.service.ts` (`situationOf`). Testes em `ride.service.spec.ts`, bloco "situation shown": casos "at/after the departure time" e "expired request on the driver side too". O `httpMock.verify()` do `afterEach` (linha 89–91) prova que não houve PATCH nem POST |
| CA8: `accepted`/`declined`/`auto-cancelled` mantêm a situação depois da saída (só o que estava pendente vira encerrado) | atendido | `ride.service.spec.ts`, "should keep %s after the departure as %s" |
| Plano "Situação mostrada": `accepted` aparece como `confirmed` | atendido | `ride.service.ts` (`situationOf`). Spec: "should show accepted before the departure as confirmed" |
| Base de CA1: o pedido aparece em "Meus pedidos" (passageiro) e em "Pedidos recebidos" (motorista), com a viagem (origem, destino, saída) | atendido | `listMyRequests` e `listReceivedRequests` em `ride.service.ts`. Testes "should bring the session passenger requests…" e "should bring the requests on the session driver trips…" |
| Base de CA6: a outra pessoa vê "Recusado" (`declined`) nos dois lados | atendido | Os dois testes de listagem trazem um `declined` e conferem a situação. Os da listagem recebida verificam o lado do motorista |
| Regra extra "Cada pessoa vê só o primeiro nome da outra" | atendido | O `ProfileRecord` só lê `firstName`, e o `summarize` monta `otherPersonFirstName`. O teste usa `toEqual` estrito com perfis completos (`lastName` e contadores) e prova que nada além do primeiro nome sai |
| RN03: conta bloqueada pode consultar | atendido | `sessionUserId()` não exige `requestRide.allowed`. Teste "should still list for a blocked account" |
| Falha de rede vira `RIDE_FAILED` (base do CA12 na tela) | atendido | O `catchError(toRideFailed)` cobre as duas listagens. O `it.each` falha em cada uma das três leituras |
| CA1 completo (criação), CA2–CA7, CA9–CA12 | fora desta tarefa | Tarefa 1 e Tarefas 3 a 9 do plano |

Os testes rodaram com `npx ng test --watch=false`: 37 arquivos e 599 testes, todos passando.

Também conferi que o json-server `1.0.0-beta.15` instalado aceita o filtro `campo:in=` usado nas consultas (`node_modules/json-server/lib/where-operators.js` e README, linha 179). Os nomes usados no código (`RideRequest`, `passengerId`, `tripId`, `firstName`) seguem o glossário de `docs/architecture.md` (linhas 291–297).

Uma observação que não é apontamento: as listas saem ordenadas pela saída mais próxima, e nem a spec nem o plano pedem isso. É só o jeito de mostrar uma lista que a tela já precisa ter, não muda nenhuma regra de negócio, então não considero escopo inflado. Decidir se fica é com o usuário.

## Apontamentos

Arquivos analisados:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.model.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.spec.ts`
- `/home/user/bora-la-utfpr/specs/4-solicitar-carona/spec.md`
- `/home/user/bora-la-utfpr/specs/4-solicitar-carona/plan.md`
