# Parecer de Conformidade — Tarefa 1 (Issue #7, US11), rodada 2

**Veredito:** APROVADO

Como verifiquei: li o `spec.md` primeiro, depois o parecer e as decisões da rodada 1. Li o diff inteiro em relação a `894bb25` (as mudanças estão no índice, ainda sem commit). `npm run test:ci` passou: 40 arquivos e 796 testes, um a mais que na rodada 1, sem falhas. Não alterei nenhum arquivo. O parecer ainda precisa ser gravado em `specs/7-cancelar-compromissos/reviews/tarefa-01-conformidade-r2.md`, e isso cabe ao fluxo.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Apontamento 1 da r1 (CA11): um pedido `auto-cancelled` dá `ALREADY_CANCELLED` com "Este compromisso já foi cancelado." e nada é gravado | atendido | `apps/web/src/app/core/rides/cancellation.service.ts:97`; teste em `cancellation.service.spec.ts:202` (`expectNone` para qualquer chamada que não seja GET) |
| Apontamento 2 da r1: `hasDeparted` e `toRideFailed` são reaproveitados do `RideService`, sem cópia | atendido | as duas funções agora são exportadas em `apps/web/src/app/core/rides/ride.service.ts:96` e `:126`, e o `CancellationService` as importa em `cancellation.service.ts:14`. Não sobrou cópia local. O `ride.service.spec.ts` continua passando |
| CA1 (serviço, pedido pendente): grava o cancelamento com alvo = pedido, `actorId` = passageiro, motivo, `isAutomatic: false` e `isLate: false`; depois muda o pedido para `cancelled`; não cria infração e não mexe em `users` | atendido | `cancellation.service.ts:109-129`; teste "should record the cancellation of a pending request..." no spec |
| CA1 (as situações "Cancelado por você" e "Cancelado pelo passageiro: <motivo>") | fora desta tarefa (tarefas 3 e 4). O rótulo provisório "Cancelado", decidido por Gabriel e registrado no plano, está presente | `ride.model.ts` (`RideRequestSituation`), `my-trips-page.ts` (`SITUATION_LABELS`), `my-trips-page.spec.ts` |
| CA6: "", "   ", "não vou" e "não  vou " são inválidos e "não vou conseguir" é válido | atendido | `cancellation-reason.ts`, `cancellation-reason.spec.ts` |
| CA6: motivo inválido dá `INVALID_REASON`, nada é gravado e a mensagem sai com o texto exato | atendido | `cancellation.service.ts` (checagem antes de qualquer chamada HTTP); teste `it.each` com `httpMock.expectNone(() => true)` |
| CA11: pedido já cancelado (`cancelled`) dá `ALREADY_CANCELLED` | atendido | `cancellation.service.ts:97`; teste "should refuse an already cancelled request..." |
| CA11: saída já passada dá `TRIP_DEPARTED` e nada é gravado; o caso limite (saída = agora) também é testado | atendido | `cancellation.service.ts:102`; teste em `cancellation.service.spec.ts:217` |
| Tarefa: pedido de outra pessoa é tratado como defeito (`Error`, não erro normalizado) | atendido | `cancellation.service.ts` (checagem de `passengerId`); teste correspondente |
| CA10 (base): falha de rede ou de servidor vira `RIDE_FAILED`; se a gravação do cancelamento falha, o pedido não é alterado | atendido | `catchError(toRideFailed)` em `cancellation.service.ts:123,154,165`; testes com status 0 e 500 e com falha no POST |
| CA10 (base): a nova tentativa depois de falha no passo do pedido reaproveita o cancelamento já gravado, sem POST repetido | atendido | `cancellation.service.ts:118-123`; teste em `cancellation.service.spec.ts:283` |
| `db.json`: coleções vazias `cancellations` e `infractions`; `RideRequestStatus` ganha `cancelled` | atendido | `db.json:262-263`, `ride.model.ts` |
| Escopo: as mudanças em `ride.service.ts` se limitam a exportar as duas funções, como o apontamento 2 autoriza. Em `ride.service.spec.ts` entram só os casos `cancelled` → `cancelled`, que vêm da situação provisória autorizada. Nada de comportamento além do pedido | atendido | `ride.service.ts:91-96,125-126`; `ride.service.spec.ts:665,687` |

## Apontamentos

(nenhum)

Arquivos relevantes:
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.service.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation-reason.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation-reason.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.model.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.model.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/my-trips/my-trips-page.ts
- /home/user/bora-la-utfpr/db.json
