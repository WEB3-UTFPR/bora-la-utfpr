# Parecer de Conformidade: Tarefa 3, rodada 2

**Veredito:** APONTAMENTOS

O diff contra `05400b332c4a5b936fbc3506a314560e8f189687` (só `apps/`) está no índice, sem commit. Li inteiros os dois arquivos que mudaram: `apps/web/src/app/core/rides/ride.service.ts` e `ride.service.spec.ts`.
- **Testes:** `npx ng test --watch=false` passou com 37 arquivos e 638 testes. Na rodada 1 eram 636; os 2 novos são os testes de A e B.
- **Lint:** `npx ng lint` deu "All files pass linting."

## Conferência dos apontamentos aceitos na rodada 1

| # | Apontamento | Situação | Onde |
| --- | --- | --- | --- |
| A | Quando a falha acontecia depois de o pedido já estar `accepted`, não havia como tentar de novo, e o CA5 ficava pela metade | **corrigido** | `ride.service.ts:232-234`: `accept` passa a aceitar o pedido `accepted` que já tem reserva gravada. `ride.service.ts:351-357`: `confirmReservation` não grava a reserva de novo nem refaz o PATCH, e sempre refaz o cancelamento automático. Teste em `ride.service.spec.ts:992`: o retry só cancela `req-2`, com `expectNone` para nova reserva e para PATCH em `req-1`. |
| B | A nova tentativa com 15 minutos ou menos deixava uma reserva confirmada presa a um pedido `awaiting-confirmation` | **corrigido** | `ride.service.ts:243`: o ramo `awaiting-confirmation` só vale quando ainda não há reserva (`!reserved`). Se ela já existe, a nova tentativa completa o aceite como `accepted`. Teste em `ride.service.spec.ts:968`. O efeito é tratar a decisão como tomada na primeira tentativa, que foi feita com mais de 15 minutos e é quando a reserva recebeu `confirmedAt`. Isso é coerente com a decisão da spec "Regra dos 15 minutos: conta no momento do aceite". |

Sem regressão. O caso de defeito "aceitar pedido `accepted`" continua barrado quando não há reserva do pedido (teste it.each dos estados, sem reservas). Os testes da rodada 1 continuam passando sem alteração.

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA3: com mais de 15 min, o aceite cria a reserva e o pedido fica `accepted` | atendido | ride.service.ts:247, 327-359; spec.ts testes "should create the reservation…" e "a bit more than 15 minutes" |
| CA4 (aceite): com 15 min ou menos, o pedido só vai para `awaiting-confirmation`, sem reserva | atendido | ride.service.ts:243-245; spec.ts it.each "exactly / less than 15 minutes" |
| CA5: os outros pedidos ativos com o mesmo `departureAt` viram `auto-cancelled`, e os de outro horário não mudam; a nova tentativa completa o que faltou | atendido | ride.service.ts:362-400; spec.ts:992 |
| CA6 (motorista): a recusa grava `declined` com `decidedAt` | atendido no caminho normal (ver apontamento C) | ride.service.ts:256-270 |
| CA7: viagem lotada dá `TRIP_FULL` e viagem não agendada dá `TRIP_CANCELLED`, sem gravar nada, com as mensagens da spec | atendido | ride.service.ts:94-111; spec.ts testes TRIP_FULL/TRIP_CANCELLED com `expectNothingWritten` |
| CA8 (ação barrada): aceitar ou recusar na hora da saída ou depois dá `TRIP_DEPARTED` | atendido | ride.service.ts:100-102, 263-265 |
| Abandono: "a nova tentativa acerta o que ficou pela metade, sem criar reserva repetida" | atendido quando a nova tentativa é outro aceite (spec.ts:944, 968, 992); não atendido quando a ação seguinte é recusar (apontamento C) | ride.service.ts:256-270 |
| CA12 (serviço): erro HTTP vira `RIDE_FAILED` | atendido | spec.ts it.each de falhas no aceite (7 passos) e na recusa (3 passos) |
| Glossário (`RideRequest`, `Reservation`, `rideRequestId`, `decidedAt`, `confirmedAt`) | atendido | coerente com docs/architecture.md §5.1 |

Não há escopo inflado. A retomada do pedido `accepted` com reserva é exatamente o que A pedia.

## Apontamentos

C. **Recusar depois de um aceite que falhou no meio deixa uma reserva confirmada ligada a um pedido "Recusado".** Ver `apps/web/src/app/core/rides/ride.service.ts:259-262`.
   Critério violado: a tabela "Situações de um pedido" diz que um pedido Recusado ocupa vaga: "Não". Também o CA6, "o pedido passa a 'Recusado'", e o Abandono no meio: "se a segunda gravação falhar, a tela informa a falha e a nova tentativa acerta o que ficou pela metade".
   Evidência: o aceite grava a reserva com `POST /reservations` e falha no `PATCH` do pedido. Esse é o cenário que o próprio teste `spec.ts:944` provoca. O pedido continua `pending` e a tela segue oferecendo "Aceitar" e "Recusar". Se o motorista tocar em "Recusar", `decline` chama `loadForDecision(requestId, false)` e por isso nem lê as reservas. `assertPendingOnOwnTrip` passa, porque o pedido está `pending`, e o PATCH grava `declined`. A reserva `confirmed` do pedido continua no banco. Ela ocupa uma vaga na conta de `seatRefusal` para os outros pedidos e na busca (o "Vagas disponíveis = oferecidas − reservas confirmadas" da Tarefa 5). Também pode liberar placa e cor ao passageiro recusado no CA10, que se baseia na reserva confirmada. Nenhum teste cobre recusar com uma reserva já gravada para o pedido.
   Observação para a triagem: o defeito já existia no diff da rodada 1 e não foi apontado naquela rodada. É da mesma família de B (reserva sem dono coerente), mas aparece por outro caminho, o da recusa. Por isso não pode ser tratado como correção incompleta de A ou B. Esta é a rodada 2: se o usuário aceitar este apontamento, o fluxo para e escala, pela regra das duas rodadas.
