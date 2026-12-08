# Parecer de Conformidade — Tarefa 5

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA3: a viagem fica cancelada, e todo pedido pendente, aguardando ou confirmado nela é cancelado. O cancelamento é gravado com alvo = viagem e a viagem muda por último. | atendido (serviço) | `apps/web/src/app/core/rides/cancellation.service.ts:191-205`, `:259-261`, `:374-378`; testes em `apps/web/src/app/core/rides/cancellation.service.spec.ts:655`, `:694` |
| CA7 (motorista): cancelamento tardio com reserva confirmada grava a infração ligada ao cancelamento, reconta o `infractionCount` e devolve `infractionRecorded`. Com 15 minutos ou mais, ou sem reserva confirmada, não há infração. | atendido | `cancellation.service.ts:198`, `:233`, `:307-341`; testes `cancellation.service.spec.ts:694`, `:715`, `:754` |
| CA8: o motorista que cancela tarde com 3 passageiros confirmados gera uma única infração para a viagem. | atendido | `cancellation.service.ts:200` (um cancelamento por viagem, uma infração por cancelamento); teste `cancellation.service.spec.ts:715` (`expectNone` de um segundo POST em `/infractions`) |
| CA6 (reaproveitado em `cancelTrip`): motivo inválido não grava nada | atendido | `cancellation.service.ts:172-174`; teste `cancellation.service.spec.ts:768` |
| Só o motorista cancela; outra pessoa é tratada como defeito, sem gravar nada | atendido | `cancellation.service.ts:179-181`; teste `cancellation.service.spec.ts:781` |
| CA11 (viagem): viagem já cancelada dá ALREADY_CANCELLED. Saída já passada, ou viagem `active`/`completed`, dá TRIP_DEPARTED. Nos dois casos nada é gravado. | atendido (serviço) | `cancellation.service.ts:182-189`; testes `cancellation.service.spec.ts:792`, `:804` |
| CA10: falha de conexão ou de servidor vira RIDE_FAILED e a viagem continua como estava. A nova tentativa não duplica o cancelamento nem a infração e completa só o que falta. | atendido (serviço; o botão desabilitado é da Tarefa 8) | `cancellation.service.ts:224-239`, `:262`; testes `cancellation.service.spec.ts:824`, `:839`, `:855` |
| CA4/CA5: `onlyToday` não é usado | fora desta tarefa (Tarefa 6) | `cancellation.service.ts:162`, `:169` |
| Mensagens na tela do motorista | fora desta tarefa (Tarefa 8) | — |

Testes: `npm run test:ci` passou com 41 arquivos e 848 testes, todos aprovados.

Notas de verificação (não são apontamentos):
- O filtro `status:in=` em `cancellation.service.ts:260` segue o padrão que o projeto já usa com o json-server (por exemplo, `ride.service.ts:513`).
- A ordem das gravações segue o plano: cancelamento, infração, reservas, pedidos e por último a viagem. Em falha parcial, os passos anteriores ficam gravados, como a spec aceita na seção "Abandono no meio".
- A extração de `carryOut` e a troca de `cancelRequestStatus` por `cancelRequestStatuses` só reorganizam o código já existente. Os testes de `cancelRequest` continuam passando e não entrou comportamento fora da spec.
- Os termos `Cancellation`, `Infraction`, `actorId`, `tripId`, `rideRequestId` e `cancellationId` batem com o glossário em `docs/architecture.md:303-305`.

## Apontamentos

