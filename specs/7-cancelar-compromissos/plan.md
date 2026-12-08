# Plano — Issue #7

## Decisões técnicas

- **Regras de Angular e estilo:** as mesmas das histórias anteriores (`.agents/rules/01-angular-strict-rules.md`): standalone, Signals, `inject()`, `@if`/`@for`, Reactive Forms tipados, PrimeNG, estilos só em `apps/web/src/styles.css` com tokens. Só erro HTTP vira a mensagem de falha da spec; defeito interno vai ao `ErrorHandler` com mensagem genérica (padrão da US08). Textos: todos da tabela "Mensagens exibidas" da spec.
- **Contrato do `db.json`** (`// TODO #22`):
  - `rideRequests.status` ganha `'cancelled'`; `reservations.status` passa a ser `'confirmed' | 'cancelled'` (só a confirmada ocupa vaga, como já é hoje); `trips.status` já tem `'cancelled'`;
  - coleção nova `cancellations`: `{ id, actorId, rideRequestId, tripId, reason, cancelledAt, isAutomatic, isLate }`. Um cancelamento tem um alvo só: o pedido (`rideRequestId` preenchido, `tripId` nulo) ou a viagem (`tripId` preenchido, `rideRequestId` nulo). `actorId` e `reason` ficam nulos no automático. `isLate` guarda a classificação de cancelamento tardio, decidida na primeira tentativa;
  - coleção nova `infractions`: `{ id, userId, cancellationId, createdAt }`;
  - `users.infractionCount` passa a ser o número de infrações gravadas da pessoa: a gravação recalcula pela contagem (`GET /infractions?userId=`) em vez de somar 1, para que a nova tentativa não conte duas vezes (CA10).
- **Service novo:** `CancellationService` em `core/rides/cancellation.service.ts` (modelos em `core/rides/cancellation.model.ts`), com o mesmo relógio `RIDE_CLOCK` e o mesmo padrão de erro do `RideService`:
  - `cancelRequest(requestId, reason)`: passageiro, pedido `pending` ou `accepted` (com reserva);
  - `cancelTrip(tripId, reason, onlyToday)`: motorista; `onlyToday` só importa quando a viagem tem `recurringScheduleId`;
  - erros novos: `INVALID_REASON` (motivo com menos de 3 palavras, sem nenhuma gravação) e `ALREADY_CANCELLED`; reaproveita `TRIP_DEPARTED` e `RIDE_FAILED`. O resultado diz se houve infração, para a tela mostrar o aviso do CA7.
- **Motivo (CA6, RN14):** função pura `hasValidReason(text)` em `core/rides/cancellation-reason.ts`: divide por espaços, ignora pedaços vazios e exige 3 ou mais. A tela usa a mesma função como validador do formulário, e o serviço confere de novo antes de gravar.
- **Ordem das gravações (CA10), sem transação:** (1) procura um cancelamento já gravado para o alvo; se não houver, grava-o, com `isLate` calculado agora; (2) se `isLate`, procura a infração desse cancelamento e grava se faltar, e então recalcula o `infractionCount`; (3) cancela a reserva confirmada (se houver); (4) por último muda o pedido (ou os pedidos e, por fim, a viagem) para `cancelled`. Como a mudança de situação é o último passo, quem olha a lista vê o compromisso como estava até tudo terminar, e a nova tentativa reaproveita o que já foi gravado.
- **Tardio (CA7, CA8, RN15, RN16):** menos de 15 minutos entre o cancelamento e a saída. Passageiro: só se o pedido tem reserva confirmada. Motorista: só se a viagem tem ao menos uma reserva confirmada; é um cancelamento por viagem, logo uma infração por viagem, não importa quantos passageiros.
- **Recorrente (CA4, CA5, RN12):** com `onlyToday = false`, o serviço busca as viagens da mesma `recurringScheduleId` com saída igual ou depois da escolhida e ainda `scheduled`, e repete o cancelamento de viagem em cada uma, com o mesmo motivo. A `RecurringSchedule` não muda.
- **Situação mostrada:** `RideRequestSituation` ganha `'cancelled-by-passenger'` e `'cancelled-by-driver'`, e `RideRequestSummary` ganha `cancellationReason: string | null`. A situação sai do cancelamento gravado: alvo é o pedido → pelo passageiro; alvo é a viagem → pelo motorista. A tela escreve "Cancelado por você" quando quem olha é quem cancelou, e o texto com o motivo para a outra pessoa.
- **Automático (CA9, RN19):** o `cancelOthersAtSameTime` do `RideService` passa a gravar, para cada pedido cancelado automaticamente, um cancelamento com `isAutomatic: true`, `actorId` e `reason` nulos e `isLate: false`, sem infração.
- **Fecha o `// TODO #7`:** `seatRefusal` e `tripRefusal` passam a tratar `status: 'cancelled'` como cancelada; `active` e `completed` passam a ser tratados como viagem que já saiu.
- **Telas:**
  - componente compartilhado `CancelReasonDialog` em `shared/components/cancel-reason-dialog/` (PrimeNG `Dialog` + `Textarea`, formulário tipado com o validador do motivo, opção "Apenas hoje" só quando pedida). Ele só coleta o motivo; quem chama o serviço é a página;
  - `MyTripsPage`: botão "Cancelar" em "Meus pedidos" (pedidos "Pendente" e "Confirmado"), situações novas nas duas listas e a lista nova "Viagens que ofereço" (viagens futuras e agendadas do motorista, com link para `/trips/<id>`), vinda de `TripService.listMyOfferedTrips()`;
  - `TripDetailPage`: botão "Cancelar viagem" quando `isOwnTrip`, com "Apenas hoje" quando a viagem é de programação. `PublicTrip` ganha `isRecurring: boolean`.

## Tarefas

- [x] **Tarefa 1 — Cancelar pedido pendente no serviço**
  - Cobre: CA1, CA6 e CA11 (serviço, pedido pendente) e a base do CA10.
  - Teste primeiro: `cancellation-reason.spec.ts` prova que "", " ", "não vou" e "não vou " são inválidos e "não vou conseguir" é válido. `cancellation.service.spec.ts` prova que `cancelRequest` num pedido `pending` grava o cancelamento (alvo = pedido, `actorId` = passageiro, motivo, `isLate: false`) e muda o pedido para `cancelled`, sem infração; que motivo inválido dá `INVALID_REASON` sem nenhuma gravação; que pedido já cancelado dá `ALREADY_CANCELLED`; que a saída já passada dá `TRIP_DEPARTED`; que pedido de outra pessoa é defeito; que falha de rede vira `RIDE_FAILED`; e que a nova tentativa depois de falha no passo do pedido reaproveita o cancelamento já gravado.
  - Arquivos previstos: `core/rides/cancellation-reason.ts`, `cancellation.model.ts`, `cancellation.service.ts` e os `.spec.ts`; `core/rides/ride.model.ts` (status `cancelled`); `db.json` (coleções vazias `cancellations` e `infractions`); e, decidido por Gabriel durante a tarefa, `RideRequestSituation` ganha a situação provisória `'cancelled'` e `features/my-trips/my-trips-page.ts` o rótulo "Cancelado" (a tarefa 3 troca pelas situações finais).

- [x] **Tarefa 2 — Cancelar reserva confirmada no serviço, com infração tardia**
  - Cobre: CA2 e CA7 (passageiro) e CA10.
  - Teste primeiro: `cancellation.service.spec.ts` prova que `cancelRequest` num pedido `accepted` cancela a reserva e o pedido (a vaga volta: a consulta de reservas confirmadas não a traz mais); que faltando menos de 15 minutos grava `isLate: true`, uma infração ligada ao cancelamento e o `infractionCount` recalculado, e devolve que houve infração; que com 15 minutos ou mais não há infração; e que a nova tentativa depois de falha não duplica a infração nem a conta duas vezes.
  - Arquivos previstos: `core/rides/cancellation.service.ts`, `.spec.ts`, `ride.model.ts` (status da reserva); e, pelo apontamento 1 aceito na revisão, `core/rides/ride.service.ts` e `.spec.ts` (o pedido de carona só conta reserva confirmada) e `features/trips/trip-detail/trip-detail-page.spec.ts` (só a URL esperada no teste).

- [x] **Tarefa 3 — Mostrar quem cancelou e o motivo nas listas (serviço)**
  - Cobre: CA1, CA2 e CA3 ("a outra pessoa vê").
  - Teste primeiro: `ride.service.spec.ts` prova que `listMyRequests` e `listReceivedRequests` trazem `cancelled-by-passenger` com o motivo quando o alvo do cancelamento é o pedido, e `cancelled-by-driver` com o motivo quando o alvo é a viagem; e que os outros pedidos seguem com `cancellationReason: null`.
  - Arquivos previstos: `core/rides/ride.model.ts`, `ride.service.ts`, `.spec.ts`; e, para trocar a situação provisória da Tarefa 1, `features/my-trips/my-trips-page.ts` e `.spec.ts` (só os rótulos provisórios; a Tarefa 4 completa a tela).

- [x] **Tarefa 4 — "Cancelar" em Meus pedidos, com a caixa do motivo**
  - Cobre: CA1, CA2, CA6, CA7 (aviso), CA10 e CA11 (tela do passageiro) e a situação nova em "Pedidos recebidos".
  - Teste primeiro: `cancel-reason-dialog.spec.ts` prova que o botão de confirmar só envia com 3 palavras e mostra "Informe um motivo com pelo menos três palavras."; que fechar não envia nada; e que "Apenas hoje" só aparece quando pedida. `my-trips-page.spec.ts` prova o botão "Cancelar" só em "Pendente" e "Confirmado"; as mensagens "Pedido cancelado.", "Reserva cancelada. O motorista foi avisado." e a da infração; "Cancelado por você" em "Meus pedidos" e "Cancelado pelo passageiro: <motivo>" em "Pedidos recebidos"; as mensagens de já cancelado e já saiu; falha com nova tentativa e botão desabilitado durante o envio.
  - Arquivos previstos: `shared/components/cancel-reason-dialog/` (`.ts`, `.html`, `.spec.ts`), `features/my-trips/my-trips-page.ts`, `.html`, `.spec.ts`, `styles.css`.

- [x] **Tarefa 5 — Cancelar viagem avulsa no serviço**
  - Cobre: CA3, CA7 e CA8 (motorista), CA10 e CA11 (viagem).
  - Teste primeiro: `cancellation.service.spec.ts` prova que `cancelTrip` grava um cancelamento com alvo = viagem, cancela as reservas confirmadas e os pedidos pendentes, aguardando e aceitos, e por último muda a viagem para `cancelled`; que com reserva confirmada e menos de 15 minutos grava uma única infração para o motorista, mesmo com 3 passageiros; que sem reserva confirmada não há infração; que só o motorista cancela (outra pessoa é defeito); que viagem já cancelada ou já saída é barrada; e que a nova tentativa não duplica nada.
  - Arquivos previstos: `core/rides/cancellation.service.ts`, `.spec.ts`.

- [x] **Tarefa 6 — Cancelar ocorrência recorrente: "Apenas hoje" ou as seguintes**
  - Cobre: CA4, CA5 e CA8 (programação).
  - Teste primeiro: `cancellation.service.spec.ts` prova que, numa ocorrência de programação, `onlyToday = true` cancela só ela; que `onlyToday = false` cancela ela e as seguintes ainda agendadas da mesma programação, cada uma com seu cancelamento e seus pedidos, sem tocar nas anteriores nem em outra programação; e que a infração tardia aparece no máximo uma vez por viagem.
  - Arquivos previstos: `core/rides/cancellation.service.ts`, `.spec.ts`.

- [x] **Tarefa 7 — "Viagens que ofereço" em Minhas viagens**
  - Cobre: passo técnico que leva o motorista ao detalhe da própria viagem (decisão "Onde o motorista cancela").
  - Teste primeiro: `trip.service.spec.ts` prova que `listMyOfferedTrips` traz só as viagens do motorista da sessão, agendadas e com saída futura, da mais próxima para a mais distante. `my-trips-page.spec.ts` prova a lista com link para `/trips/<id>`, o estado vazio "Você não tem viagens agendadas." e a falha com nova tentativa.
  - Arquivos previstos: `core/trips/trip.service.ts`, `trip.model.ts`, `.spec.ts`, `features/my-trips/my-trips-page.ts`, `.html`, `.spec.ts`; e `app.spec.ts` (só responder a consulta nova no teste da rota `/my-trips`). Revisão com um revisor só (conformidade), por decisão de Gabriel para economizar uso nas tarefas de tela.

- [x] **Tarefa 8 — "Cancelar viagem" no detalhe, com "Apenas hoje"**
  - Cobre: CA3, CA4, CA5, CA6, CA7 (aviso), CA10 e CA11 (tela do motorista).
  - Teste primeiro: `trip-detail-page.spec.ts` prova que o botão só aparece para o motorista da viagem; que "Apenas hoje" só aparece em viagem de programação e é repassada ao serviço; a mensagem "Viagem cancelada. Os passageiros foram avisados." e a da infração; as de já cancelada e já saiu; falha com nova tentativa e botão desabilitado durante o envio. `trip.service.spec.ts` prova o `isRecurring` no `PublicTrip`.
  - Arquivos previstos: `features/trips/trip-detail/trip-detail-page.ts`, `.html`, `.spec.ts`, `core/trips/trip.model.ts`, `trip.service.ts`, `.spec.ts`. Revisão com um revisor só (conformidade), por decisão de Gabriel para economizar uso nas tarefas de tela.

- [x] **Tarefa 9 — Registrar o cancelamento automático sem infração e fechar o `TODO #7`**
  - Cobre: CA9 e a dívida `// TODO #7` da US08.
  - Teste primeiro: `ride.service.spec.ts` prova que, ao confirmar uma reserva faltando menos de 15 minutos, cada pedido do mesmo horário cancelado automaticamente ganha um cancelamento `isAutomatic: true`, sem `actorId`, sem motivo, `isLate: false` e sem infração, e que a nova tentativa não o duplica; e que aceitar ou confirmar numa viagem `cancelled` dá `TRIP_CANCELLED`, enquanto `active` ou `completed` dá `TRIP_DEPARTED`.
  - Arquivos previstos: `core/rides/ride.service.ts`, `.spec.ts`; e, pelo apontamento 1 aceito na revisão, `core/rides/cancellation.service.ts` e `.spec.ts` (só reaproveitar o cancelamento do mesmo tipo).

## Critérios sem tarefa

-
