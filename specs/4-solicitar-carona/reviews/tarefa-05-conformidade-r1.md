# Parecer de Conformidade — Tarefa 5

**Veredito:** APONTAMENTOS

Escopo revisado: `git diff --cached HEAD -- apps` (5 arquivos: `core/trips/trip.service.ts`, `trip.service.spec.ts`, `features/trips/trips-page.spec.ts`, `trip-detail/trip-detail-page.spec.ts`, `trip-form/trip-form-page.spec.ts`). As três specs de tela estão dentro dos arquivos previstos depois da ampliação autorizada que o plano registra. Nelas a mudança se limita a responder a nova consulta `GET /reservations`, sem asserção nova nem asserção removida.

Testes: `npx ng test --watch=false` deu 37 arquivos e 679 testes passando. `npx ng lint` deu "All files pass linting." Conferi também que o json-server 1.0.0-beta.15 instalado aceita o operador `campo:in=` (README, linha 179, e `lib/parse-where.js`), então a consulta única da busca funciona contra o servidor real.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA3: na busca, a reserva confirmada ocupa vaga (vagas disponíveis = oferecidas − reservas confirmadas) | atendido | `apps/web/src/app/core/trips/trip.service.ts:298`, `:363`; teste `trip.service.spec.ts:397` |
| CA3: no detalhe, as vagas disponíveis caem uma unidade | atendido | `trip.service.ts:385-399`; teste `trip.service.spec.ts:577` |
| CA1 / RN08: pedidos pendentes não descontam vaga (a consulta filtra `status=confirmed` e não lê `rideRequests`) | atendido | `trip.service.ts:381`; testes `trip.service.spec.ts:420`, `:588` |
| RN27 / "Vagas na busca": viagem lotada some da busca | atendido | `trip.service.ts:363`; teste `trip.service.spec.ts:433` |
| Plano, Tarefa 5: viagem lotada fica indisponível no detalhe | atendido, mas em conflito com o CA10 (ver Apontamento A) | `trip.service.ts:396`; teste `trip.service.spec.ts:599` |
| Fechar o `// TODO #4` do `TripService` | atendido. O `TODO #4` que resta fica em `core/auth/auth.ts:210`, que é a permissão de pedir carona (Tarefa 6), não o `TripService`. | `trip.service.ts` (linha removida no diff) |
| Abandono / falha de rede na consulta de reservas: vira a falha normalizada da busca e permite nova tentativa | atendido | `trip.service.ts:379-383`; testes `trip.service.spec.ts:454`, `:623` |
| Substituto do json-server marcado com `// TODO #22` | atendido pela marcação que já existe na classe | `trip.service.ts:308` |
| Glossário (`Reservation`) | atendido. O código usa o modelo `Reservation` de `core/rides/ride.model.ts`. | `trip.service.ts` (import) |

## Apontamentos
A. **Uma viagem lotada fica indisponível no detalhe até para o passageiro com reserva confirmada, o que vai impedir o CA10** — `apps/web/src/app/core/trips/trip.service.ts:396-399`
   Critério violado: o CA10 diz: "Dado que minha reserva foi confirmada, quando eu abrir o detalhe da viagem antes da saída, então verei a placa completa e a cor do veículo". Já a decisão "Vagas na busca" e a RN27 (`docs/prd.md:350`) só pedem que a viagem lotada saia da **busca** ("não aparecem como opções disponíveis na busca"). Nem a spec nem o PRD pedem que o detalhe fique indisponível.
   Evidência: `getPublicTrip` agora tem um segundo `switchMap` que lança `UNAVAILABLE_ERROR` quando `availableSeats` chega a 0. O teste `trip.service.spec.ts:599` ("should report a trip with every seat reserved as unavailable") prova esse comportamento. Exemplo: numa viagem de uma vaga, ou quando o aceite ocupa a última vaga, o passageiro que acabou de ser confirmado abre `/trips/:tripId` e recebe "indisponível". Assim não vê a placa e a cor que o CA10 garante. O caminho de ponta a ponta da Tarefa 10 ("o passageiro volta e vê 'Confirmado' e a placa") também quebra se a reserva for a última vaga. A implementação segue ao pé da letra o texto da Tarefa 5 no `plan.md` ("vira indisponível no detalhe"). Por isso o conflito está entre o plano e a spec, e quem decide é o usuário. Uma saída é o detalhe mostrar a viagem lotada como "sem vagas", sem tratá-la como inexistente. Outra é aceitar o comportamento e resolver o CA10 na Tarefa 9 por outro caminho.
