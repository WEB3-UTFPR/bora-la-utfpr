# Parecer de Conformidade: Tarefa 3

**Veredito:** APONTAMENTOS

Testes: `npx ng test --watch=false` passou com 37 arquivos e 636 testes, sem falhas. Diff lido por inteiro: `apps/web/src/app/core/rides/ride.service.ts` e `ride.service.spec.ts`.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA3: aceite com mais de 15 min cria a reserva e o pedido fica `accepted` | atendido | ride.service.ts:238, 320-338; spec.ts testes "should create the reservation..." e "a bit more than 15 minutes" |
| CA4 (aceite): com 15 min ou menos, só `awaiting-confirmation`, sem reserva | atendido no caminho normal (ver apontamento 2) | ride.service.ts:235-236; spec.ts it.each "exactly / less than 15 minutes" |
| CA5: outros pedidos ativos do mesmo `departureAt` viram `auto-cancelled`; outro horário não é tocado | atendido no caminho normal (ver apontamento 1) | ride.service.ts:345-385 |
| CA6 (motorista): recusa grava `declined` com `decidedAt`, sem reserva | atendido | ride.service.ts:248-262 |
| CA7: viagem lotada dá `TRIP_FULL` e não agendada dá `TRIP_CANCELLED`, sem gravar nada; mensagens iguais às da spec | atendido | ride.service.ts:94-111; spec.ts testes TRIP_FULL e TRIP_CANCELLED com `expectNothingWritten` |
| CA8 (ação barrada): aceitar e recusar na hora da saída ou depois dão `TRIP_DEPARTED`, sem gravar nada | atendido | ride.service.ts:103-105 e 253-255 |
| Abandono: "se a segunda gravação falhar [...] a nova tentativa acerta o que ficou pela metade, sem criar reserva repetida" | atendido só para a falha no PATCH do pedido | ride.service.ts:320; spec.ts:944 |
| CA12 (serviço): erro HTTP vira `RIDE_FAILED` | atendido | spec.ts it.each de falhas no aceite e na recusa |
| Glossário (`RideRequest`, `Reservation`, `rideRequestId`, `decidedAt`, `confirmedAt`) | atendido | coerente com docs/architecture.md, seção 5.1 |

Sem escopo inflado. As verificações de defeito (quem decide não é o motorista, ou o pedido não está pendente) protegem o próprio critério e não acrescentam comportamento visível.

## Apontamentos
1. **Uma falha depois de o pedido já estar `accepted` não tem nova tentativa possível, e o CA5 fica pela metade.** `apps/web/src/app/core/rides/ride.service.ts:299` e `:345-385`
   Critério violado: CA5, "meus outros pedidos ainda pendentes ou aguardando confirmação para o mesmo horário passam a 'Cancelado automaticamente'". Também CA12, "a tela informa o problema [...] e posso tentar de novo", e o Abandono, "a nova tentativa acerta o que ficou pela metade".
   Evidência: o teste do it.each de falhas (spec.ts:975, passos 4, 5 e 6: ler os outros pedidos, ler as outras viagens, cancelar outro pedido) exige `RIDE_FAILED`. Nesse ponto a reserva e o PATCH `accepted` já foram gravados. A mensagem manda tentar de novo, mas a nova chamada a `accept` cai em `assertPendingOnOwnTrip`, porque o status já não é `pending`, e lança `Error` de defeito. Assim os pedidos do mesmo horário continuam ativos e nada no código conclui o cancelamento automático. Nenhum teste cobre a nova tentativa nesse cenário.

2. **A nova tentativa com 15 minutos ou menos deixa uma reserva confirmada presa a um pedido `awaiting-confirmation`.** `apps/web/src/app/core/rides/ride.service.ts:235-236`
   Critério violado: CA4, "o pedido fica 'Aguardando sua confirmação', sem ocupar vaga". Também o Abandono, "a nova tentativa acerta o que ficou pela metade".
   Evidência: suponha que a primeira tentativa, com mais de 15 minutos, grave a reserva e falhe no PATCH, e que a nova tentativa ocorra quando faltam 15 minutos ou menos. O ramo `timeLeft <= LAST_MINUTE_MS` grava `awaiting-confirmation` sem olhar a reserva desta mesma solicitação, já presente em `reservations`. A reserva confirmada continua ocupando a vaga, embora o pedido diga que ainda não ocupa. Se o passageiro recusar ou não responder, a vaga fica perdida. O código não trata esse caso e nenhum teste o cobre: o teste de spec.ts:944 só refaz a tentativa com mais de 15 minutos.
