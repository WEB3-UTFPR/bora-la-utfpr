# Parecer de Conformidade — Tarefa 2 (rodada 2)

**Veredito:** APROVADO

Base: `git diff f472667c0215731ea3f1d9114f7e3eff088322c0` (diff completo da tarefa, não commitado). `npm run test:ci`: 40 arquivos e 805 testes, todos passando. Na rodada 1 eram 804, e o teste novo é o do apontamento aceito.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA2: `cancelRequest` num pedido `accepted` cancela a reserva confirmada e depois o pedido | atendido | `apps/web/src/app/core/rides/cancellation.service.ts:124` (aceita `pending` e `accepted`), `:183` (relê a reserva `status=confirmed`), `:147` e `:237-249` (PATCH da reserva para `cancelled`, antes do pedido); teste `cancellation.service.spec.ts:392` |
| CA2: a vaga volta a ficar disponível (busca e detalhe) | atendido | `ride.model.ts` (`ReservationStatus = 'confirmed' \| 'cancelled'`). Todas as leituras de `reservations` filtram `status=confirmed`: `core/trips/trip.service.ts:395`, `core/rides/ride.service.ts:236`, `:396`, `:552` e `cancellation.service.ts:183` |
| CA2: o motorista vê "Cancelado pelo passageiro: <motivo>" | fora desta tarefa | Tarefas 3 e 4 do plano |
| CA7 (passageiro): com menos de 15 min e reserva confirmada, grava `isLate: true`, a infração ligada ao cancelamento e o `infractionCount` recalculado, e devolve que houve infração | atendido | `cancellation.service.ts:135`, `:146`, `:200-234`; teste `cancellation.service.spec.ts:424`. O teste confere o corpo do POST com `cancellationId` e que o contador vale a contagem (3), não o valor anterior + 1 |
| CA7: com 15 minutos ou mais não há infração | atendido | comparação `<` estrita em `isLateFor`; testes `cancellation.service.spec.ts:392` e `:410` (exatamente 15 min) |
| CA7: pedido pendente não gera infração, mesmo tarde | atendido | `cancellation.service.ts:135`; teste `cancellation.service.spec.ts:454` |
| CA7: "a tela avisa" | fora desta tarefa | Tarefa 4. Aqui o serviço devolve `infractionRecorded`, como o plano pede |
| CA10: a falha vira `RIDE_FAILED` e o pedido continua como estava | atendido | `cancellation.service.ts:233`, `:248`; teste `cancellation.service.spec.ts:468` |
| CA10: a nova tentativa completa o que faltou sem duplicar o registro nem a infração, e sem contar duas vezes | atendido | reaproveita o cancelamento gravado, procura a infração por `cancellationId` antes de gravar e recalcula o contador pela contagem; testes `cancellation.service.spec.ts:484`, `:512` e `:528` (o `isLate` decidido na primeira tentativa é mantido) |
| Apontamento 1 aceito na rodada 1: `requestRide` conta só reserva `confirmed`, e o passageiro pode pedir de novo depois de cancelar a reserva | atendido | `apps/web/src/app/core/rides/ride.service.ts:234-237` (`&status=confirmed`); teste `ride.service.spec.ts:201`. O `expectOne` usa a URL exata com o filtro, então o teste prova que a consulta mudou. O helper `reservationsUrl` e `trip-detail-page.spec.ts:522-524` só tiveram a URL esperada ajustada, como o plano emendado prevê |
| Escopo: arquivos tocados estão dentro de "Arquivos previstos" (com a emenda do apontamento 1) | atendido | `git diff --stat`: `cancellation.service.ts`/`.spec.ts`, `ride.model.ts`, `ride.service.ts`/`.spec.ts`, `trip-detail-page.spec.ts`, `plan.md` (só a linha de arquivos previstos) e os pareceres da rodada 1. Nenhum comportamento além do pedido |
| Glossário (`Reservation.status`, `Infraction { id, userId, cancellationId, createdAt }`, `infractionCount`) | atendido | `ride.model.ts`, `cancellation.service.ts:26-32` |
| "Assume que": `// TODO #22` e `// TODO #14` | atendido | `cancellation.service.ts:99`, `:197` |

## Apontamentos

(nenhum)
