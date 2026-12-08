# Parecer de Conformidade — Tarefa 2

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA2: a reserva confirmada é cancelada quando o passageiro cancela com motivo válido (`cancelRequest` num pedido `accepted`) | atendido | `apps/web/src/app/core/rides/cancellation.service.ts:124` (aceita `pending` e `accepted`), `:180-185` (relê a reserva confirmada), `:237-249` (PATCH da reserva para `cancelled`); teste `cancellation.service.spec.ts:392` |
| CA2: a vaga volta a ficar disponível (busca e detalhe) | atendido | `ride.model.ts:26,40` (`ReservationStatus = 'confirmed' \| 'cancelled'`). A contagem de vagas já filtra `status=confirmed` em `core/trips/trip.service.ts:395` e `core/rides/ride.service.ts:395`, então a reserva `cancelled` deixa de ocupar vaga. Teste: `cancellation.service.spec.ts:392` e o auxiliar `expectReservationCancelled` (PATCH `{ status: 'cancelled' }`) |
| CA2: o pedido fica cancelado, e a mudança do pedido é o último passo | atendido | `cancellation.service.ts:146-149`; testes `cancellation.service.spec.ts:392`, `:468` (com a reserva falhando, o pedido não é tocado) |
| CA2: o motorista vê "Cancelado pelo passageiro: <motivo>" | fora desta tarefa | Tarefas 3 e 4 do plano |
| CA7 (passageiro): faltando menos de 15 min com reserva confirmada, grava `isLate: true`, uma infração ligada ao cancelamento e o `infractionCount` recalculado, e devolve que houve infração | atendido | `cancellation.service.ts:35-39`, `:135`, `:200-234`, `:149`; teste `cancellation.service.spec.ts:424` (corpo do POST da infração com `cancellationId`, e contador = contagem de 3 infrações, não o valor anterior + 1) |
| CA7: com 15 minutos ou mais não há infração | atendido | `cancellation.service.ts:38` (`<` estrito); testes `cancellation.service.spec.ts:392` e `:410` (exatamente 15 min) |
| CA7: pedido pendente não gera infração, mesmo tarde | atendido | `cancellation.service.ts:135` (`reservations.length > 0 && ...`); teste `cancellation.service.spec.ts:454` |
| CA7: "a tela avisa" | fora desta tarefa | Tarefa 4. Nesta tarefa, o serviço devolve `infractionRecorded`, como o plano pede |
| CA10: a falha vira `RIDE_FAILED` e o pedido continua como estava | atendido | `cancellation.service.ts:233`, `:248`; teste `cancellation.service.spec.ts:468` |
| CA10: a nova tentativa não duplica a infração nem a conta duas vezes | atendido | `cancellation.service.ts:139-140` (reaproveita o cancelamento gravado), `:218-222` (só grava a infração se ela não existe), `:223-230` (contador recalculado pela contagem); testes `cancellation.service.spec.ts:484`, `:512` |
| CA10: a classificação de tardio é decidida na primeira tentativa ("Abandono no meio": a nova tentativa completa só o que falta) | atendido | `cancellation.service.ts:149`, `:205` (usa o `isLate` gravado); teste `cancellation.service.spec.ts:528` |
| Glossário (`docs/architecture.md`: `Reservation.status`, `Infraction { id, userId, cancellationId, createdAt }`, `infractionCount`) | atendido | `cancellation.service.ts:26-32`, `ride.model.ts:26` |
| `// TODO #14` e `// TODO #22` ("Assume que") | atendido | `cancellation.service.ts:99-101`, `:197-198` |
| Testes executados (`npm run test:ci`) | atendido | 40 arquivos e 804 testes passaram |

## Apontamentos

(nenhum)

> Observação fora desta tarefa (não reprova): o `requestRide` em `apps/web/src/app/core/rides/ride.service.ts:233-241` busca as reservas sem filtrar por `status`. Com isso, depois que o passageiro cancela a reserva, um novo pedido para a mesma viagem dá `ALREADY_REQUESTED`. Já o pedido pendente cancelado (Tarefa 1) permite pedir de novo. A spec não diz se o passageiro pode pedir de novo depois de cancelar, por isso isto não é falha de conformidade desta tarefa. Cabe ao usuário decidir se isso vira uma nova Issue.
