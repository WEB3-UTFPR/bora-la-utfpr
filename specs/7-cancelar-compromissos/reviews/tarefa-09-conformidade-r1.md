# Parecer de Conformidade — Tarefa 9

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA9: um cancelamento automático da US08, mesmo com menos de 15 min para a saída, fica registrado como automático e não gera infração | atendido | `apps/web/src/app/core/rides/ride.service.ts` (`saveAutomaticCancellations`, `cancelOthersAtSameTime`); teste "should record each auto-cancelled request as automatic..." em `ride.service.spec.ts`: um `Cancellation` por pedido com `isAutomatic: true`, `actorId: null`, `reason: null`, `isLate: false`. O teste também confere que nada vai para `/infractions` nem para `/users` |
| CA9 + CA10: a nova tentativa não duplica o registro automático | atendido | teste "should not duplicate the automatic cancellation when retrying..." em `ride.service.spec.ts`. Na segunda tentativa, `flushAutoCancelling(['req-2'], [saved])` confere que nenhum POST é feito e só o PATCH do pedido é refeito |
| Fechar o `TODO #7` (spec, linha 112: "viagem cancelada" passa a ser `status: 'cancelled'`) | atendido | `ride.service.ts`, `closedTripRefusal`: `cancelled` dá `TRIP_CANCELLED` e `active`/`completed` ou saída já passada dá `TRIP_DEPARTED`. Não sobra nenhum `TODO #7` em `apps/` (verificado com grep) |
| Aceitar ou confirmar numa viagem `cancelled` dá `TRIP_CANCELLED`, e `active`/`completed` dá `TRIP_DEPARTED`, sem gravar nada | atendido | `TRIP_STATUS_REFUSALS`, usado nos `it.each` de `accept` e `confirm` em `ride.service.spec.ts`, com `expectNothingWritten()` |
| Testes rodam | atendido | `npm run test:ci`: 41 arquivos e 887 testes passando |

## Apontamentos

