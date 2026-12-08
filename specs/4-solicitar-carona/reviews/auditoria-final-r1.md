# Auditoria Final — Issue #4

**Veredito:** NÃO PRONTO

Os 12 critérios de aceite da spec estão implementados e cada um tem teste. Testes, lint e build passam. Duas pendências bloqueiam o PR, e as duas são de rastreabilidade e documentação, não de funcionamento: (A) faltam três marcadores `// TODO` de dívida declarada; (B) o `specs/README.md` tem duas linhas que mentem sobre o que foi entregue nesta US08.

Fontes conferidas:
- `specs/4-solicitar-carona/spec.md` (`status: aprovada`), lido sem consultar o `plan.md`.
- O diff inteiro `81effb1a..HEAD`: 14 commits, 69 arquivos.
- Os 41 arquivos de `reviews/`.

Execução, em `apps/web`:
- `npx ng test --watch=false`: **38 arquivos, 761 testes, todos passando.**
- `npx ng lint`: "All files pass linting."
- `npx ng build`: concluído, com o aviso `bundle initial exceeded maximum budget` (656,03 kB para um orçamento de 500 kB). Não comparei com a `develop`. O `my-trips-page` é carregado sob demanda (lazy), então o aviso deve ser anterior a esta branch.

## Critérios de aceite da spec

| # | Critério | Situação | Evidência (arquivo:linha / teste) |
| --- | --- | --- | --- |
| CA1 | Pedido "Pendente" aparece para o motorista e em "Meus pedidos", e as vagas não mudam | atendido | `core/rides/ride.service.ts:208` (`requestRide` grava `pending` sem reserva). Testes: `ride.service.spec.ts:120`, `:375`; `trip-detail-page.spec.ts:530`; `trip.service.spec.ts` "should not subtract pending requests" (busca e detalhe); ponta a ponta em `app.spec.ts:1027` |
| CA2 | Vários pedidos pendentes no mesmo horário | atendido | `ride.service.ts:208`: só confere a mesma viagem. Testes: `ride.service.spec.ts:142`; `my-trips-page.spec.ts:368` |
| CA3 | Com mais de 15 minutos, o aceite fica "Confirmado", cria a reserva e a vaga cai na busca e no detalhe | atendido | `ride.service.ts:259-283`; `core/trips/trip.service.ts:305`, `:378`. Testes: `ride.service.spec.ts:779`, `:877`; `trip.service.spec.ts:386`, `:595`; `app.spec.ts:1027` |
| CA4 | Com 15 minutos ou menos, o pedido fica "Aguardando sua confirmação" sem ocupar vaga; a confirmação cria a reserva com `attendanceConfirmedAt` | atendido | `ride.service.ts:279` (`<= LAST_MINUTE_MS`) e `:338` (`attendanceConfirmedAt = now`). Testes: it.each "exactly / less than 15 minutes"; `ride.service.spec.ts:1201`; `my-trips-page.spec.ts:411`; `app.spec.ts:1094` |
| CA5 | Os outros pedidos ativos no mesmo horário viram "Cancelado automaticamente", sem punição | atendido (ver observação 1) | `ride.service.ts:468` (`cancelOthersAtSameTime`, compara `departureAt`). Testes: `ride.service.spec.ts:779`, `:993`, `:1201`, `:1328`; `my-trips-page.spec.ts:401`; `app.spec.ts:1094` |
| CA6 | Recusa do motorista ou do passageiro fica "Recusado" e a outra pessoa vê | atendido | `ride.service.ts:292`, `:348`. Testes: `ride.service.spec.ts:1097`, `:1430`; `my-trips-page.spec.ts:118` (lado do motorista), `:198`, `:368` |
| CA7 | Viagem lotada ou não agendada: aceite e confirmação são barrados com a mensagem da spec, sem criar reserva | atendido | `ride.service.ts:130` (`seatRefusal`). Testes: `ride.service.spec.ts:894`, `:1256`, it.each `cancelled/active/completed` no aceite e na confirmação; `my-trips-page.spec.ts:218` e o equivalente no lado do passageiro |
| CA8 | Pedido pendente ou aguardando aparece como "Encerrado: a viagem já saiu", sem ações | atendido | `ride.service.ts:108` (`situationOf`, calculado e nunca gravado); `TRIP_DEPARTED` em accept, decline, confirm e refuse. Testes: `ride.service.spec.ts:690` e o bloco "situation shown"; `my-trips-page.spec.ts:153`, `:411` |
| CA9 | Pedido ativo ou reserva na mesma viagem impede a duplicação, com a mensagem da spec | atendido | `ride.service.ts:208` (consulta `rideRequests` e `reservations` antes do POST). Testes: `ride.service.spec.ts:163`, `:180`, `:202`; `trip-detail-page.spec.ts:630` |
| CA10 | Placa completa e cor só para o passageiro confirmado e antes da saída; visitante, motorista de outra viagem e passageiro pendente não veem | atendido | `ride.service.ts:530` (`confirmedVehicle`); a `PublicTrip` não leva placa nem cor. Testes: `ride.service.spec.ts:1520`; `trip-detail-page.spec.ts:737`, `:781` e os demais do bloco "plate and color"; `app.spec.ts:1027` |
| CA11 | Visitante vai a `/auth/sign-in` e volta para a viagem; conta pendente ou bloqueada vê o botão desligado com o motivo; o motorista não vê o botão | atendido | `trip-detail-page.ts:173`, `:212`; `features/auth/sign-in/sign-in.ts:30`, `:156`. Testes: `trip-detail-page.spec.ts:574`, `:612` e it.each de pendente/bloqueada; `sign-in.spec.ts` "goes back to the trip detail…" |
| CA12 | A falha informa e deixa tentar de novo; o botão fica desabilitado enquanto a ação está em andamento | atendido | `trip-detail-page.ts` (estado `sending`); `my-trips-page.ts` (`run`: `RIDE_FAILED` não recarrega a lista). Testes: `trip-detail-page.spec.ts:559`, `:654`; `my-trips-page.spec.ts:235`, `:254`, `:295` e os equivalentes do lado do passageiro |

As demais decisões do entendimento também foram conferidas e estão atendidas:
- **Mensagens:** todas as frases da tabela "Mensagens exibidas" estão literais no código.
- **Somente o primeiro nome:** `summarize` expõe só `firstName`.
- **Pedido na própria viagem:** "Esta viagem é sua." (`OWN_TRIP`).
- **Menu:** o link "Minhas viagens" aparece só para quem entrou.
- **Rota:** `/my-trips` usa o `signedInGuard`.
- **Busca:** viagem lotada some (RN27) e o `// TODO #4` do `TripService` foi fechado.
- **Conta de demonstração:** `passageiro@demo.boralautfpr.com.br` foi criada em `db.json`, com e-mail confirmado, sem bloqueio e com o perfil `user-demo-passenger`.

### Apontamentos aceitos nas revisões: correção conferida no código

| Tarefa / # | Apontamento | Corrigido? | Onde |
| --- | --- | --- | --- |
| 03-A | Sem nova tentativa depois de falha no cancelamento automático | sim, no serviço | `ride.service.ts` (`reserved && status === 'accepted'` em accept e confirm); `ride.service.spec.ts:993`, `:1328` |
| 03-B | Reserva presa a um pedido `awaiting-confirmation` | sim | `ride.service.ts:279` (`!reserved && …`) |
| 05-A | Viagem lotada indisponível no detalhe impedia o CA10 | sim | `trip.service.ts` (`getPublicTrip` abre com 0 vagas); teste "should still open a trip with every seat reserved…" |
| 06-A | Conta pendente ou bloqueada não voltava para a viagem | sim | `sign-in.ts:30`, `:156` |
| 07-A | `isRideServiceError` duplicado | sim | exportado em `core/rides/ride.service.ts` e usado nas duas telas |
| 07-B | Rótulo "Aguardando sua confirmação" | sim | `my-trips-page.ts` (`SITUATION_LABELS`) |
| 09-A | Placa sem o `LicensePlatePipe` | sim | `trip-detail-page.html` |
| 09-B | Nome de campo `plate` em vez de `licensePlate` | sim | `ConfirmedVehicle.licensePlate` |
| 09-C | Falha de placa e cor engolida | sim | `vehicleFailed` com "Tentar novamente" |
| 10-A | Requisição inesperada perdida no `waitFor` | sim | `app.spec.ts` (`unexpected` e `failOnUnexpected` em `onTestFinished`) |

Apontamentos recusados, com justificativa registrada. Devem constar da lista de recusados do PR:
- **03-C:** recusar depois de um aceite que falhou no meio deixa uma reserva confirmada.
- **06-B:** o comentário diz "US04 CA11" em vez de "US08 CA11".
- **06-C:** `it.each` repetido.
- **10-B:** o simulador aceita `POST` com id.

Nenhuma tarefa passou de duas rodadas de revisão.

## Pendências que bloqueiam o PR

A. **Faltam três `// TODO` da dívida declarada.** A seção "Assume que" da spec lista quatro premissas, e só a primeira (json-server, `#22`) tem marcador no código. Faltam:
   1. "Encerramento pela hora da saída calculado na tela" (`#22`): `situationOf`, em `apps/web/src/app/core/rides/ride.service.ts:108`, e o comentário de `RideRequestSituation`, em `ride.model.ts`, não têm `// TODO #22`.
   2. "Viagem cancelada é qualquer `status` diferente de `scheduled`" (`#7`): `seatRefusal` e `tripRefusal`, em `ride.service.ts:130` e `:150`, citam a regra mas não têm `// TODO #7`.
   3. "Placa e cor valem até a saída" (`#12`): `confirmedVehicle`, em `ride.service.ts:530`, tem `TODO #22` (RLS), mas não tem `// TODO #12` (encerramento da viagem pela US13).

   Não verifiquei se as Issues #22, #7 e #12 estão abertas, porque o Bash estava restrito a diff e testes. Confira no GitHub.

B. **`specs/README.md` tem duas linhas desatualizadas pela entrega desta Issue.**
   - **Linha #9:** ainda diz "CA8 fica para US08/US02". O CA8 da US07 (pedir carona conforme o perfil) foi entregue aqui como CA11. A observação precisa dizer que foi fechado na US08.
   - **Linha #8:** ainda diz "CA5 completo fica para a US08". Pela própria spec 8, isso é "a prova com passageiro aceito" de que cada ocorrência tem as suas vagas. A spec da US08 não incorporou esse item e nenhum teste do diff cobre "reserva numa ocorrência não muda as vagas da outra". O comportamento decorre de `availableSeats` ser calculado por `tripId`, mas falta a prova. Decida entre duas saídas: incluir o teste, o que exige autorização, porque está fora do plano; ou abrir uma Issue de manutenção e apontar a linha para ela.

## Observações que não bloqueiam (para triagem e registro no PR)

1. **Resíduo do 03-A na tela.** A nova tentativa só existe enquanto a lista desatualizada estiver aberta. O ramo `RIDE_FAILED` não recarrega a lista, então o botão "Aceitar" ou "Confirmar" continua lá. Se a falha acontecer depois do PATCH para `accepted` (só no cancelamento automático) e a pessoa recarregar a página, o pedido aparece "Confirmado" e sem ação. Os outros pedidos do mesmo horário ficam "Pendente" para sempre, e o CA5 fica pela metade. É candidato a Issue de manutenção, junto com o 03-C recusado, que é da mesma família.
2. **Pedido novo no mesmo horário de uma reserva já confirmada.** `requestRide` não barra esse caso. Um aceite posterior gera duas reservas confirmadas no mesmo horário, o que contraria o espírito da RN09. A spec não define esse caso: o CA2 só cobre "ainda não tenho reserva confirmada". Isto é para o PRD ou para uma nova Issue, não para este PR.
3. **Botão desligado em viagem lotada.** No detalhe, a viagem lotada mostra o botão desligado com "Não há mais vagas nesta viagem." (`trip-detail-page.ts:178`). A spec só prevê essa mensagem "ao aceitar ou confirmar". É consequência direta do 05-A aceito e está documentada no `architecture.md`. Vale citar no PR como comportamento derivado.
4. **Comentário errado, recusado como 06-B.** O "US04 CA11" continua em `sign-in.ts:149` e `sign-in.spec.ts:358`. A recusa está registrada, mas o comentário aponta para a história errada. Inclua na próxima Issue de manutenção, como o próprio Gabriel indicou.
5. **Senha da conta de demonstração sem teste.** Nenhum teste confere o resumo da senha de `passageiro@demo…` em `db.json`; o teste ponta a ponta usa contas geradas. Antes da demonstração, entre com `demo1234` à mão.
6. **Perfil inteiro na rede.** `GET /users?id:in=` traz o perfil inteiro do json-server (sobrenome incluído). A tela só mostra o primeiro nome, como a spec pede, e a limitação está coberta pelo `// TODO #22` em `summarize`.
7. **Mesmo rótulo para o motorista.** O motorista também vê "Aguardando sua confirmação" em "Pedidos recebidos". O texto é literal da spec (07-B), mas soa estranho do lado dele. É uma questão de redação para uma spec futura.

## Escopo do PR

Não há escopo inflado. Os arquivos fora do previsto têm autorização registrada:
- `sign-in.ts` e `.spec.ts`: decisão 06-A.
- `core/rides/` na Tarefa 7: decisão 07-A.

Os testes de `trip-form-page.spec.ts` e `trips-page.spec.ts` só passaram a responder a nova consulta de `reservations`. O `styles.css` só ganhou as classes das telas novas.

## Documentação

- **prd.md:** ok. A US08 passou para `Live`. Os CAs continuam `[ ]`, como nas outras histórias `Live` (convenção do projeto).
- **architecture.md:** ok.
  - O glossário de `Reservation` ganhou `tripId` e `passengerId`, com a justificativa e o `// TODO #22`.
  - O mapa de rotas implementadas tem as quatro linhas da US08.
  - O "Apoio da US08" descreve os estados, a regra dos 15 minutos, a retomada sem duplicar e a conta de demonstração.
  - O histórico está na 1.8.0.
  - Está coerente com o código: `RideService`, `RIDE_CLOCK`, `isOwnTrip` sem expor `driverId`, e placa e cor só por `confirmedVehicle`.
- **specs/README.md:** a linha #4 está correta ("Aprovada, implementada (10 tarefas)"). As linhas #8 e #9 precisam mudar (pendência B).

## Matéria-prima para a seção "O que este PR faz e por quê"

- Novo `RideService` (`core/rides/`), com pedidos (`rideRequests`) e reservas (`reservations`) no json-server. O aceite com mais de 15 minutos confirma a reserva. Com 15 minutos ou menos, o pedido espera a confirmação do passageiro, que já vale como confirmação de presença (RN10). Ao confirmar, os outros pedidos do mesmo horário são cancelados automaticamente (RN09).
- Sem transação no json-server, aceite e confirmação gravam em sequência, conferindo as vagas logo antes. A nova tentativa completa o que ficou pela metade sem duplicar a reserva (`// TODO #22` para a operação atômica no Supabase).
- O detalhe da viagem ganhou o botão "Solicitar carona", que leva o visitante a entrar e trazê-lo de volta, fica desligado com o motivo para conta pendente ou bloqueada e some na viagem do próprio motorista. Também mostra placa e cor só ao passageiro confirmado (RN28).
- Nova tela "Minhas viagens" (`/my-trips`), com "Pedidos recebidos" (aceitar/recusar) e "Meus pedidos" (confirmar/recusar na última hora). A situação "Encerrado: a viagem já saiu" é calculada na hora de mostrar.
- A busca passou a descontar as reservas confirmadas das vagas e a esconder a viagem lotada (RN27), fechando o `// TODO #4` deixado pela US07. Entrou também a conta de demonstração do passageiro.
