# Auditoria Final — Issue #7

**Veredito:** PRONTO PARA PR

Base: `git diff origin/develop...HEAD` (merge-base c9bed24), lido contra o `spec.md` original. `npm run test:ci` passou com 41 arquivos e 890 testes. `npm run lint` deu "All files pass linting." Não alterei nenhum arquivo.

## Critérios de aceite da spec
| # | Critério | Situação | Evidência |
| --- | --- | --- | --- |
| CA1 | Pedido pendente cancelado: aparece "Cancelado por você" para o passageiro e "Cancelado pelo passageiro: <motivo>" para o motorista; o cancelamento é gravado e não gera infração | entregue | `cancellation.service.ts` `cancelRequest`; `ride.service.ts` `shownCancellation`; `my-trips-page.ts` `situationLabel`; `my-trips-page.spec.ts:201,449,779` |
| CA2 | Reserva cancelada e vaga liberada | entregue | `cancelReservations` grava o status `cancelled`. Todas as leituras de `reservations` filtram `status=confirmed` (`trip.service.ts:424`, `ride.service.ts:262,422,630`). Testes em `my-trips-page.spec.ts:797` e `ride.service.spec.ts:201` |
| CA3 | Viagem cancelada, com os pedidos pendentes, aguardando e aceitos dela | entregue | `cancelOneTrip` e `TRIP_ACTIVE_REQUEST_STATUSES`; a viagem é a última gravação. Testes em `cancellation.service.spec.ts:692,731` |
| CA4 | "Apenas hoje" cancela só a ocorrência escolhida | entregue | `cancelTrip` (`onlyToday`); `[offerOnlyToday]="trip.isRecurring"`; teste em `trip-detail-page.spec.ts` (it.each CA4/CA5) |
| CA5 | Sem "Apenas hoje", cancela a escolhida e as seguintes; as anteriores e a programação não mudam | entregue | `followingOccurrences` (mesma programação, `status=scheduled`, saída igual ou posterior); a caixa começa desmarcada (`cancel-reason-dialog.ts`) |
| CA6 | Motivo com menos de 3 palavras | entregue | `hasValidReason` na caixa e de novo no serviço; `cancellation-reason.spec.ts`; `my-trips-page.spec.ts:826` |
| CA7 | Infração no cancelamento tardio, `infractionCount` e aviso na tela | entregue | `isLate` só com reserva confirmada e comparação `<` 15 min; `recordInfraction`; mensagens em `my-trips-page.ts` e `trip-detail-page.ts`; `my-trips-page.spec.ts:812` |
| CA8 | No máximo uma infração por viagem cancelada tarde | entregue | `cancellation.service.spec.ts:752,1090,1138` |
| CA9 | Cancelamento automático registrado, sem infração | entregue | `ride.service.ts` `saveAutomaticCancellations` (`isAutomatic: true`, `isLate: false`); testes em `ride.service.spec.ts:1567,1598` |
| CA10 | Falha: nova tentativa sem duplicar e botão desabilitado | entregue | `carryOut` reaproveita o cancelamento já gravado; a infração é procurada por `cancellationId` e o contador é recontado; `my-trips-page.spec.ts:878,897`; testes CA10 da `trip-detail-page.spec.ts` |
| CA11 | Já saiu ou já cancelado | entregue | `ALREADY_CANCELLED` e `TRIP_DEPARTED` em `cancelRequest` e `cancelTrip`; testes CA11 do serviço e das duas telas |

Dívida declarada:
- `// TODO #22` está em `cancellation.model.ts:1`, em `cancellation.service.ts` (classe, `cancelRequest`, `cancelTrip`) e em `ride.service.ts` (`cancelOthersAtSameTime`, `cancellationsOf`).
- `// TODO #13` está em `cancellation.model.ts:9`.
- `// TODO #14` está em `cancellation.service.ts:395`.
- Não sobra nenhum `TODO #7` em `apps/` nem em `docs/` (conferi com grep).
- A existência das Issues #22, #13 e #14 no GitHub não foi conferida, porque eu não tinha acesso ao GitHub. A spec traz o link de cada uma.

Fora de escopo: nada foi implementado. O diff não tem chat, aviso de infração, bloqueio, sequência de recuperação, conclusão de viagem, edição de viagem, notificação nem desfazer cancelamento.

Processo: as tarefas 01, 02 e 09 tiveram rodada 2, e todos os pareceres r2 estão APROVADOS, sem apontamento. As tarefas 07 e 08 tiveram só o revisor de conformidade, por decisão do Gabriel registrada no `plan.md`.

## Pendências que bloqueiam o PR
Nenhuma.

## Documentação
- prd.md: ok. US11 está com o status `Live`.
- architecture.md: ok e coerente com o código. O glossário de `Cancellation` tem `isLate` e `reason` opcional. A tabela §6 tem as duas linhas da US11 (`/my-trips`, `/trips/:tripId`). O "Apoio da US11" descreve a ordem das gravações, o reaproveitamento por tipo (manual ou automático) e o cancelamento automático. O histórico tem a versão 1.9.0.
- specs/README.md: ok. A linha da #7 diz "Aprovada, implementada (9 tarefas)".

## Matéria-prima para a seção "O que este PR faz e por quê"
- Cria o `CancellationService` (`core/rides/`). O passageiro cancela o pedido ou a reserva e o motorista cancela a viagem, sempre com um motivo de pelo menos 3 palavras. Cada cancelamento grava um `Cancellation` com um alvo só, e a vaga é liberada.
- O cancelamento tardio (menos de 15 min, numa carona confirmada) grava `isLate`, uma `Infraction` e o `infractionCount` recontado, com no máximo uma infração por viagem. Aviso e bloqueio ficam para a #14.
- Na viagem de programação, "Apenas hoje" escolhe entre cancelar só a ocorrência ou ela e as seguintes. As seguintes são canceladas antes da escolhida, para que a nova tentativa ache o que faltou.
- O cancelamento automático da US08 passa a deixar registro (`isAutomatic`), sem infração. Viagem `cancelled` agora é um status real, o que fecha os `TODO #7` do `RideService`.
- Sem transação no json-server, cada passo confere o que já existe antes de gravar, então uma nova tentativa depois de falha não duplica registro nem infração (`// TODO #22`).
