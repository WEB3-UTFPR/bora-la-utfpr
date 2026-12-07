# Plano — Issue #4

## Decisões técnicas

- **Regras de Angular e estilo:** as mesmas das histórias anteriores (`.agents/rules/01-angular-strict-rules.md`): standalone, Signals, `inject()`, `@if`/`@for`, Reactive Forms tipados quando houver formulário, PrimeNG, estilos só em `apps/web/src/styles.css` com tokens. Só erro HTTP ou tempo esgotado vira a mensagem de falha da spec; defeito interno vai ao `ErrorHandler` com mensagem genérica e uma ação (padrão da US02/US03). Textos: todos da tabela "Mensagens exibidas" da spec.
- **Contrato do `db.json`** (`// TODO #22`):
  - coleção `rideRequests`: `{ id, tripId, passengerId, status, requestedAt, decidedAt }`, com `status` gravado `'pending' | 'awaiting-confirmation' | 'accepted' | 'declined' | 'auto-cancelled'`;
  - coleção `reservations`: `{ id, rideRequestId, tripId, passengerId, confirmedAt, status: 'confirmed', attendanceConfirmedAt, participated: null }`. `tripId` e `passengerId` repetem dados do pedido porque o json-server não junta coleções; assim a contagem de vagas é um `GET /reservations?tripId=&status=confirmed`. `attendanceConfirmedAt` só é preenchido na confirmação de última hora (CA4, RN10);
  - conta de demonstração `passageiro@demo.boralautfpr.com.br` (senha `demo1234`, confirmada, sem bloqueio) em `mockAuthAccounts`, com perfil próprio em `users`.
- **Situação mostrada:** a camada de dados devolve a situação de tela (`'pending' | 'awaiting-confirmation' | 'confirmed' | 'declined' | 'auto-cancelled' | 'expired'`). `'expired'` não é gravado: é calculado quando o pedido está `pending` ou `awaiting-confirmation` e a saída já passou (CA8). Relógio injetável (`AUTH_CLOCK` ou um equivalente em `core/rides/`) para os testes.
- **Service novo:** `RideService` em `core/rides/ride.service.ts` (modelos em `core/rides/ride.model.ts`), com `API_BASE_URL` e o perfil de `AuthService.currentUser()`:
  - `requestRide(tripId)`: confere a viagem (existe, `scheduled`, saída no futuro, não é do próprio passageiro), confere que não há pedido ativo ou reserva do passageiro nessa viagem (CA9) e cria o pedido `pending` (CA1, CA2);
  - `listMyRequests()` e `listReceivedRequests()`: pedidos do passageiro e das viagens do motorista, com a viagem (origem, destino, saída), o primeiro nome da outra pessoa e a situação de tela;
  - `accept(requestId)` e `decline(requestId)` (motorista); `confirm(requestId)` e `refuse(requestId)` (passageiro, última hora);
  - erros normalizados `{ code, message }`: `RIDE_FAILED`, `TRIP_FULL`, `TRIP_CANCELLED`, `TRIP_DEPARTED`, `ALREADY_REQUESTED`, `OWN_TRIP`.
- **Aceitar e confirmar (CA3, CA4, CA5, CA7):** em sequência, sem transação: (1) relê a viagem e as reservas confirmadas e barra lotada ou cancelada; (2) se faltam mais de 15 minutos (aceite) ou é a confirmação do passageiro, cria a reserva — só se ainda não existe reserva para esse `rideRequestId` (nova tentativa não duplica); (3) muda o pedido para `accepted`; (4) cancela automaticamente (`auto-cancelled`) os outros pedidos `pending`/`awaiting-confirmation` do passageiro com o mesmo `departureAt`. Aceite com 15 minutos ou menos só muda o pedido para `awaiting-confirmation`, sem reserva.
- **Vagas (CA3, RN27):** `TripService` passa a descontar as reservas confirmadas de cada viagem em `availableSeats` na busca e no detalhe; viagem sem vaga não aparece na busca e o detalhe a trata como indisponível. Some o `// TODO #4`.
- **Telas e rotas:**
  - `TripDetailPage` (`/trips/:tripId`): botão "Solicitar carona" e, para o passageiro com reserva confirmada, placa completa (com `LicensePlatePipe`) e cor. Placa e cor vêm de um método próprio do `RideService` que só responde para quem tem reserva confirmada (a `PublicTrip` continua sem veículo, RN28).
  - `/my-trips` → `MyTripsPage` em `features/my-trips/`, com `signedInGuard`, filha do `AppShell`; link "Minhas viagens" na `Navigation` para quem entrou.
  - Visitante que toca em "Solicitar carona" vai para `/auth/sign-in?returnUrl=/trips/<id>` (mesmo mecanismo da US02).

## Tarefas

- [x] **Tarefa 1 — Pedir carona no serviço**
  - Cobre: CA1, CA2 e CA9 (serviço) e a regra "a viagem é sua".
  - Teste primeiro: `ride.service.spec.ts` prova que `requestRide` cria um pedido `pending` com `passengerId` da sessão e `requestedAt`, sem criar reserva; que dois pedidos em viagens diferentes com o mesmo horário convivem; que pedido ativo ou reserva na mesma viagem dá `ALREADY_REQUESTED` sem gravar; que a própria viagem dá `OWN_TRIP`; que viagem cancelada ou que já saiu é barrada; e que falha de rede vira `RIDE_FAILED`.
  - Arquivos previstos: `core/rides/ride.model.ts`, `core/rides/ride.service.ts`, `.spec.ts`, `db.json` (coleções vazias e conta `passageiro@`).

- [x] **Tarefa 2 — Listar pedidos feitos e recebidos com a situação**
  - Cobre: CA8 (serviço) e a base de CA1/CA6 ("a outra pessoa vê").
  - Teste primeiro: `ride.service.spec.ts` prova que `listMyRequests` e `listReceivedRequests` trazem os pedidos certos com a viagem e só o primeiro nome da outra pessoa; que `accepted` aparece como `confirmed`; e que `pending` ou `awaiting-confirmation` com a saída já passada aparece como `expired`, sem gravar nada.
  - Arquivos previstos: `core/rides/ride.model.ts`, `ride.service.ts`, `.spec.ts`.

- [x] **Tarefa 3 — Aceitar e recusar no serviço (motorista)**
  - Cobre: CA3, CA4 (aceite), CA5, CA6 (motorista), CA7 e CA8 (ação barrada).
  - Teste primeiro: `ride.service.spec.ts` prova que aceitar com mais de 15 minutos cria a reserva e muda o pedido para `accepted` e cancela automaticamente os outros pedidos ativos do passageiro no mesmo horário; que aceitar com 15 minutos ou menos só muda para `awaiting-confirmation`; que viagem lotada ou não agendada dá `TRIP_FULL`/`TRIP_CANCELLED` sem reserva; que pedido vencido dá `TRIP_DEPARTED`; que recusar muda para `declined` com `decidedAt`; que a nova tentativa depois de falha no meio não duplica a reserva; e que falha de rede vira `RIDE_FAILED`.
  - Arquivos previstos: `core/rides/ride.service.ts`, `.spec.ts`.

- [x] **Tarefa 4 — Confirmar ou recusar a confirmação de última hora (passageiro)**
  - Cobre: CA4 (confirmação), CA5, CA6 (passageiro) e CA7.
  - Teste primeiro: `ride.service.spec.ts` prova que `confirm` cria a reserva com `attendanceConfirmedAt`, muda para `accepted` e cancela automaticamente os outros pedidos do mesmo horário; que sem vaga ou viagem cancelada é barrado sem reserva; que depois da saída dá `TRIP_DEPARTED`; e que `refuse` muda para `declined`.
  - Arquivos previstos: `core/rides/ride.service.ts`, `.spec.ts`.

- [x] **Tarefa 5 — Vagas descontam as reservas confirmadas**
  - Cobre: CA3 (vaga ocupada na busca e no detalhe) e RN27; fecha o `// TODO #4`.
  - Teste primeiro: `trip.service.spec.ts` prova que `availableSeats` = oferecidas − reservas confirmadas na busca e no detalhe, que pedidos pendentes não descontam, e que viagem sem vaga some da busca, mas continua abrindo no detalhe com 0 vagas (ajustado pelo apontamento A da revisão, aceito por Gabriel).
  - Arquivos previstos: `core/trips/trip.service.ts`, `.spec.ts`; e, autorizado por Gabriel durante a tarefa, os testes de tela que usam o `TripService` real: `features/trips/trips-page.spec.ts`, `trip-detail/trip-detail-page.spec.ts` e `trip-form/trip-form-page.spec.ts` (só para responder a nova consulta de reservas).

- [x] **Tarefa 6 — Botão "Solicitar carona" no detalhe**
  - Cobre: CA1 (tela), CA9 (tela), CA11 e CA12 (pedir).
  - Teste primeiro: `trip-detail-page.spec.ts` prova o pedido com "Pedido enviado…"; visitante levado a `/auth/sign-in?returnUrl=/trips/<id>`; botão desligado com o motivo para pendente e bloqueado; sem botão na própria viagem; mensagem de pedido duplicado; falha com nova tentativa; botão desabilitado durante o envio.
  - Arquivos previstos: `features/trips/trip-detail/trip-detail-page.ts`, `.html`, `.spec.ts`, `styles.css`; e, decidido por Gabriel durante a tarefa, `core/trips/trip.model.ts`, `trip.service.ts` e `.spec.ts` (o `PublicTrip` ganha `isOwnTrip`, calculado com a sessão, sem expor o id do motorista) e `core/auth/auth.ts` (fechar o `// TODO #4` da permissão de pedir carona); e, pelo apontamento A aceito na revisão, `features/auth/sign-in/sign-in.ts` e `.spec.ts` (conta pendente ou bloqueada também volta para o detalhe da viagem depois de entrar).

- [x] **Tarefa 7 — "Minhas viagens": pedidos recebidos (motorista)**
  - Cobre: CA1, CA3, CA6, CA7, CA8 e CA12 (tela do motorista).
  - Teste primeiro: `my-trips-page.spec.ts` prova a lista de pedidos recebidos com o primeiro nome e a situação; "Aceitar" e "Recusar" chamando o serviço e atualizando a situação; as mensagens de lotada, cancelada e encerrada; o estado vazio; falha com nova tentativa e botões desabilitados durante a ação. `navigation.spec.ts` prova o link "Minhas viagens" só para quem entrou; `app.spec.ts` prova que `/my-trips` pede login.
  - Arquivos previstos: `features/my-trips/my-trips-page.ts`, `.html`, `.spec.ts`, `app.routes.ts`, `shared/layout/navigation/navigation.html`, `.spec.ts`, `app.spec.ts`, `styles.css`.; e, pelo apontamento A aceito na revisão, `core/rides/ride.model.ts` ou `ride.service.ts` com o `.spec.ts` (reconhecedor `isRideServiceError` exportado) e `features/trips/trip-detail/trip-detail-page.ts` (passa a usá-lo).

- [x] **Tarefa 8 — "Minhas viagens": meus pedidos (passageiro)**
  - Cobre: CA2, CA4, CA5, CA6 e CA8 (tela do passageiro) e CA12.
  - Teste primeiro: `my-trips-page.spec.ts` prova a lista dos meus pedidos com cada situação da tabela da spec; "Confirmar" e "Recusar" só em "Aguardando sua confirmação"; os cancelados automaticamente sem punição; o estado vazio; falha com nova tentativa.
  - Arquivos previstos: `features/my-trips/my-trips-page.ts`, `.html`, `.spec.ts`, `styles.css`.; e, autorizado por Gabriel durante a tarefa, `app.spec.ts` (só para responder a nova consulta dos pedidos do passageiro no teste de `/my-trips`).

- [ ] **Tarefa 9 — Placa e cor para o passageiro confirmado**
  - Cobre: CA10.
  - Teste primeiro: `ride.service.spec.ts` prova que o veículo só é devolvido para quem tem reserva confirmada naquela viagem antes da saída; `trip-detail-page.spec.ts` prova que a placa completa e a cor aparecem para ele e não para visitante, motorista de outra viagem ou passageiro pendente.
  - Arquivos previstos: `core/rides/ride.service.ts`, `.spec.ts`, `features/trips/trip-detail/trip-detail-page.ts`, `.html`, `.spec.ts`.

- [ ] **Tarefa 10 — Do pedido à reserva, ponta a ponta**
  - Cobre: CA1, CA3 e CA10 pelas telas, e CA4/CA5 num segundo caminho.
  - Teste primeiro: `app.spec.ts` prova pelo roteador: o passageiro entra, pede a carona no detalhe, sai; o motorista entra, aceita em "Minhas viagens"; as vagas caem na busca; o passageiro volta e vê "Confirmado" e a placa. Segundo caminho: aceite de última hora, confirmação do passageiro e o outro pedido do mesmo horário cancelado automaticamente.
  - Arquivos previstos: `app.spec.ts`.

## Critérios sem tarefa
