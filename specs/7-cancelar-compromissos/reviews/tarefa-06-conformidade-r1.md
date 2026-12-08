# Parecer de Conformidade — Tarefa 6

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA4: com "Apenas hoje" marcado, só a ocorrência escolhida é cancelada e as outras continuam agendadas | atendido | `apps/web/src/app/core/rides/cancellation.service.ts:218`; teste `cancellation.service.spec.ts:993` (não busca a programação e não grava nada além da escolhida) |
| CA5: sem "Apenas hoje", a ocorrência e todas as seguintes da mesma programação são canceladas, cada uma com seus pedidos, e as anteriores não mudam; a programação em si não é apagada | atendido | `cancellation.service.ts:218-239`, `:279` (filtra pela mesma `recurringScheduleId`, `status=scheduled`, saída igual ou posterior à escolhida); teste `cancellation.service.spec.ts:1006` (cada ocorrência tem seu `Cancellation`, suas reservas e pedidos `cancelled`; não chega requisição para `trip-r1` nem para `/recurringSchedules`), `:1043` |
| CA8: o motorista cancela tarde: no máximo uma infração por viagem, com "Apenas hoje" ou "todas as seguintes" | atendido | `cancellation.service.ts:250` (um cancelamento e no máximo uma infração por viagem, via `carryOut`), `:237`; testes `cancellation.service.spec.ts:1054` (dois passageiros confirmados geram uma só infração; a seguinte, sem atraso, não gera nenhuma) e `:1102` |
| CA10 (na parte de programação): a falha numa ocorrência seguinte deixa a escolhida como estava, e a nova tentativa não duplica o registro | atendido | testes `cancellation.service.spec.ts:1134`, `:1155` |
| CA11 (na parte de programação): ocorrência já cancelada ou que já saiu é recusada sem buscar as seguintes | atendido | teste `cancellation.service.spec.ts:1199` |
| Testes rodando | atendido | `npm run test:ci`: 41 arquivos e 857 testes, todos passando |

## Apontamentos

