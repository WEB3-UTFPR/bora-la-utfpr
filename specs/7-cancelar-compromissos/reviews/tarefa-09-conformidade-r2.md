# Parecer de Conformidade — Tarefa 9 (rodada 2)

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA9 (spec.md:75): o cancelamento automático da US08, mesmo com menos de 15 min para a saída, fica registrado como automático e não gera infração | atendido | `apps/web/src/app/core/rides/ride.service.ts:542-547` grava os cancelamentos e só depois muda os pedidos. `ride.service.ts:560-595` (`saveAutomaticCancellations`) grava `isAutomatic: true`, `actorId: null`, `reason: null` e `isLate: false`. O teste em `ride.service.spec.ts:1567` confere o corpo de cada POST pelo `flushAutoCancelling` e confere que nada vai para `/infractions` nem para `/users` |
| CA9 com CA10: a nova tentativa não duplica o registro automático | atendido | `ride.service.spec.ts:1598`: na segunda tentativa, `flushAutoCancelling(['req-2'], [saved])` confere que não há POST e que só o PATCH do pedido é refeito |
| Apontamento 1 aceito na r1, lado `RideService`: só reaproveita o cancelamento automático | atendido | `ride.service.ts:571-574` filtra por `cancellation.isAutomatic`. O teste em `ride.service.spec.ts:1632` mostra que, com um cancelamento manual já gravado para o pedido, o automático é gravado mesmo assim |
| Apontamento 1 aceito na r1, lado `CancellationService`: só reaproveita o cancelamento manual | atendido | `cancellation.service.ts:376-377` descarta os registros automáticos na releitura do pedido. O teste em `cancellation.service.spec.ts:306` mostra que, com um automático já gravado, o manual é gravado com quem cancelou e o motivo. A releitura por `tripId` (`cancellation.service.ts:346`) não se mistura, porque o automático tem `tripId: null` |
| Exibição coerente com o apontamento: um pedido `cancelled` mostra o cancelamento manual, não o automático que sobrou | atendido | `ride.service.ts:135-137`, com teste em `ride.service.spec.ts:877`. É consequência direta do apontamento aceito, não escopo inflado |
| Fechar o `TODO #7`: aceitar ou confirmar numa viagem `cancelled` dá `TRIP_CANCELLED`, e `active`/`completed` dá `TRIP_DEPARTED`, sem gravar nada | atendido | `ride.service.ts:160-168` (`closedTripRefusal`), usado em `seatRefusal` e em `tripRefusal`. Os testes são `TRIP_STATUS_REFUSALS` (`ride.service.spec.ts:1061`), usados em `accept` (`:1235`) e em `confirm` (`:1676`) com `expectNothingWritten()`. Não sobra nenhum `TODO #7` em `apps/` (verificado com grep) |
| Testes rodam | atendido | `npm run test:ci`: 41 arquivos e 890 testes passando |

## Apontamentos

