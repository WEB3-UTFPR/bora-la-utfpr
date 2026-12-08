# Parecer de Conformidade — Tarefa 3

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1: o pedido pendente cancelado pelo passageiro aparece para o motorista como "Cancelado pelo passageiro: <motivo>". O serviço entrega `cancelled-by-passenger` com o motivo nas duas listas. | atendido (serviço) | `apps/web/src/app/core/rides/ride.service.ts:130-143`, `:694-699`; testes em `ride.service.spec.ts:760` e `:801` |
| CA2: o motorista vê "Cancelado pelo passageiro: <motivo>" em "Pedidos recebidos" quando a reserva confirmada é cancelada. Em `listReceivedRequests`, o alvo é o pedido e o resultado é `cancelled-by-passenger` com o motivo. | atendido (serviço) | `ride.service.ts:130-136`; `ride.service.spec.ts:801-844` |
| CA3: cada passageiro vê "Viagem cancelada pelo motorista: <motivo>" em "Meus pedidos". Quando o alvo é a viagem, o resultado é `cancelled-by-driver` com o motivo do motorista. | atendido (serviço) | `ride.service.ts:137-140`; `ride.service.spec.ts:760-799` (req-2), `:876-896` |
| Teste da tarefa: os outros pedidos seguem com `cancellationReason: null`. | atendido | `ride.service.ts:696-699`; `ride.service.spec.ts:760` (req-3 pending), `:801` (req-2 confirmed), `:898` (auto-cancelled); asserções antigas atualizadas em `:428`, `:440`, `:584`, `:596` |
| Pedido cancelado pelo passageiro e depois atingido pelo cancelamento da viagem continua como cancelado pelo passageiro. A spec diz que a viagem cancelada só afeta pedido "ainda pendente, aguardando ou confirmado". | atendido | `ride.service.ts:131-136`; `ride.service.spec.ts:846-874` |
| Modelo: `RideRequestSituation` troca a situação provisória `'cancelled'` por `'cancelled-by-passenger'` e `'cancelled-by-driver'`, e `RideRequestSummary` ganha `cancellationReason: string \| null` (plano, "Situação mostrada"). | atendido | `apps/web/src/app/core/rides/ride.model.ts:61-62`, `:84` |
| Troca dos rótulos provisórios da Tarefa 1 em `MyTripsPage`, como prevê a tarefa. "Cancelado por você" e o motivo ficam para a Tarefa 4. | atendido | `apps/web/src/app/features/my-trips/my-trips-page.ts:41-43`; `my-trips-page.spec.ts:402-416` |
| Termos do glossário (`Cancellation`, `rideRequestId`/`tripId` como alvo, `reason`) | atendido | `ride.service.ts:717-730`; `docs/architecture.md:303` |
| Testes rodando | atendido | `npm run test:ci`: 40 arquivos, 810 testes, todos passando |
| Tela com "Cancelado por você", o motivo para a outra pessoa e o botão "Cancelar" | fora desta tarefa (Tarefa 4) | O comentário em `my-trips-page.ts:41` marca isso como provisório |

Observações (nenhuma delas é apontamento):
- O diff também altera `specs/7-cancelar-compromissos/plan.md:42`: amplia os "Arquivos previstos" da Tarefa 3 com `my-trips-page.ts` e `.spec.ts`. O texto alterado é igual ao texto literal da tarefa no despacho, e por isso conferi contra ele. Quem decide se essa alteração do plano vale é o usuário.
- Os dois comportamentos extras saem do método já descrito no plano e não acrescentam funcionalidade:
  - Um pedido `cancelled` sem cancelamento gravado é tratado como defeito (`ride.service.ts:142`).
  - Nenhuma leitura de `/cancellations` é feita quando não há pedido cancelado (`ride.service.ts:718-721`).

  A falha de rede nessa leitura vira `RIDE_FAILED`, com teste em `ride.service.spec.ts:932`, e isso segue o padrão de erro já existente.

## Apontamentos

