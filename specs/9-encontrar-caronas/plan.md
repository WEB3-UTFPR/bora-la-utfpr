# Plano — Issue #9

## Decisões técnicas

- **Regras de Angular e estilo:** as mesmas de `.agents/rules/01-angular-strict-rules.md` já usadas na US04 — standalone sem `standalone: true`, `@if`/`@for`/`@switch`, Signals, `inject()`, PrimeNG, sem CSS por componente (estilos em `apps/web/src/styles.css` só com tokens).
- **Layout comum (ID18):** `apps/web/src/app/layout/app-shell.ts` (+ `.html`) com cabeçalho ("Caronas" → `/trips`, "Meus veículos" → `/vehicles`) e `<router-outlet />`. Em `app.routes.ts`, uma rota `''` com `component: AppShell` e `children`: `''` → redirect `trips`, `trips` (lazy `features/trips/trips.routes.ts`) e `vehicles` (lazy, como hoje).
- **Rotas de viagens (IDs 16 e 17):** `features/trips/trips.routes.ts` com `''` → `TripsPage` e `':tripId'` → `TripDetailPage`. `withComponentInputBinding()` já está em `app.config.ts`; `TripDetailPage` recebe `tripId = input.required<string>()`.
- **Dados (`core/trips/`):**
  - `trip.model.ts`: `TripDirection = 'to-campus' | 'from-campus'`, `Place { id, name, lat, lng }`, `PublicTrip { id, direction, origin, destination, departureAt, availableSeats, route: [number, number][] }` (sem placa/cor, sem `vehicleId`), `TripSearch { placeId, direction, date }`, `TripSearchResult = PublicTrip & { distanceMeters, isNearby }`, erro normalizado `{ code, message }`.
  - `trip.service.ts`: único acesso ao `json-server` para viagens e lugares. `getPlaces()`, `search(search)` (GET `/trips?direction=...`, filtra data, status, saída futura e vagas > 0, calcula distância e ordena), `getPublicTrip(id)` (GET `/trips/:id`, devolve indisponível quando cancelada/lotada/passada ou 404). Converte para `PublicTrip`, descartando campos privados. `// TODO #22` e `// TODO #4` (vagas = `offeredSeats` até existirem reservas).
  - `geo.ts`: funções puras `distanceToRouteMeters(place, route)` (haversine até o ponto mais próximo da rota) e `NEARBY_LIMIT_METERS = 100`.
  - `trip-search.store.ts` (IDs 13 e 15): service `providedIn: 'root'` com o signal `lastSearch`, usado por `TripsPage` e `TripDetailPage` (telas sem relação pai/filho). Um `effect()` grava `lastSearch` no `localStorage` (`bora-la:last-trip-search`); ao iniciar, lê o valor salvo e troca data passada por hoje.
- **Telas (`features/trips/`):**
  - `trip-search-form/trip-search-form.ts` (ID12): filho com `placeId = model<string>()`, `direction = model<TripDirection>()`, `date = model<string>()`, `places = input<Place[]>()` e `search = output<void>()`. O rótulo do local muda pelo sentido.
  - `trips-page.ts`: pai usa `[(placeId)]`, `[(direction)]`, `[(date)]`; mostra lista com `@for ... track trip.id`, selo "Passa perto de você", estados vazio/erro/carregando.
  - `trip-detail/trip-detail-page.ts`: detalhe por `tripId`, link "Voltar para a busca", estado indisponível e erro com "Tentar novamente".
  - `trip-route-map/trip-route-map.ts` (ID9): componente que desenha a rota com Leaflet + camada OpenStreetMap (com atribuição). Entra no detalhe dentro de `@defer (on viewport)` com `@placeholder`, `@loading` e `@error`.
- **Dependência nova:** `leaflet` e `@types/leaflet` (previstos em `docs/architecture.md` §2 para a história de mapas); CSS do Leaflet adicionado em `angular.json`.
- **Contrato do `db.json`:** nova coleção `places` (pontos de referência de Guarapuava com `lat`/`lng`, incluindo o campus). `trips` ganha `direction` e `route` (rotas de exemplo). Seeds cobrindo: viagem perto (≤ 100 m), longe, lotada (`offeredSeats: 0`), cancelada e passada.

## Tarefas

- [x] **Tarefa 1 — Criar o layout comum com rotas filhas e `/` levando à busca**
  - Cobre: passo técnico que destrava CA1 e CA4 (ID18).
  - Teste primeiro: `app.spec.ts` navega para `/` e espera cair em `/trips` com o cabeçalho e os dois links; navega para `/vehicles` e espera o mesmo cabeçalho com a página de veículos dentro. Falha porque hoje `/` vai para `/vehicles` e não há cabeçalho.
  - Arquivos previstos: `apps/web/src/app/app.routes.ts`, `apps/web/src/app/app.spec.ts`, `apps/web/src/app/layout/app-shell.ts`, `apps/web/src/app/layout/app-shell.html`, `apps/web/src/app/features/trips/trips.routes.ts`, `apps/web/src/app/features/trips/trips-page.ts`, `apps/web/src/app/features/trips/trips-page.html`, `apps/web/src/styles.css`.

- [x] **Tarefa 2 — Buscar caronas disponíveis por local, sentido e data**
  - Cobre: CA1, CA5 (na busca).
  - Teste primeiro: `trip.service.spec.ts` prova que `search` pede `/trips?direction=to-campus`, devolve só as viagens do dia escolhido, tira lotadas, canceladas e passadas, e não expõe `vehicleId`, placa ou cor; `trip-search-form.spec.ts` prova a ligação de mão dupla com `model()`; `trips-page.spec.ts` prova que pesquisar mostra origem, destino, horário e vagas de cada resultado.
  - Arquivos previstos: `db.json`, `apps/web/src/app/core/trips/trip.model.ts`, `apps/web/src/app/core/trips/trip.service.ts`, `apps/web/src/app/core/trips/trip.service.spec.ts`, `apps/web/src/app/features/trips/trip-search-form/trip-search-form.ts`, `.html`, `.spec.ts`, `apps/web/src/app/features/trips/trips-page.ts`, `.html`, `.spec.ts`, `apps/web/src/styles.css`, `apps/web/src/app/app.spec.ts` (só para atender o novo GET `/places` no teste de `/`; acrescentado durante a tarefa).

- [x] **Tarefa 3 — Ordenar por proximidade e ajustar o rótulo pelo sentido**
  - Cobre: CA2, CA3.
  - Teste primeiro: `geo.spec.ts` prova a distância de um ponto até a rota (perto de 0 m, ~100 m, longe); `trip.service.spec.ts` prova que as de até 100 m vêm primeiro com `isNearby` e as demais em ordem crescente; `trip-search-form.spec.ts` prova que o rótulo é "Onde você embarca" na ida e "Onde você desce" na volta; `trips-page.spec.ts` prova o selo "Passa perto de você".
  - Arquivos previstos: `apps/web/src/app/core/trips/geo.ts`, `geo.spec.ts`, `trip.service.ts`, `trip.service.spec.ts`, arquivos de `trip-search-form/` e `trips-page.*`.

- [x] **Tarefa 4 — Tratar busca sem resultado e falha na consulta**
  - Cobre: CA6, CA7 (na busca).
  - Teste primeiro: `trip.service.spec.ts` prova que erro de rede vira `{ code: 'NETWORK_ERROR', message }`; `trips-page.spec.ts` prova a mensagem de busca vazia com o formulário preenchido, e a mensagem de falha com "Tentar novamente" que refaz a mesma busca sem perder os campos; resposta de busca antiga que chega depois de sair da tela é descartada.
  - Arquivos previstos: `trip.service.ts`, `trip.service.spec.ts`, `trips-page.ts`, `trips-page.html`, `trips-page.spec.ts`.

- [x] **Tarefa 5 — Mostrar o detalhe da viagem pela rota `/trips/:tripId`**
  - Cobre: CA4, CA5 (link direto), CA7 (no detalhe).
  - Teste primeiro: `trip.service.spec.ts` prova `getPublicTrip` (disponível, indisponível por cancelada/lotada/passada/404, erro de rede) e que placa/cor não saem do service; `trip-detail-page.spec.ts` usa `RouterTestingHarness` em `/trips/trip-1` e prova que o `tripId` chega pelo `input()`, que aparecem origem, destino, data, horário e vagas, que não aparece placa nem cor, a mensagem de indisponível e a de falha com "Tentar novamente"; `trips-page.spec.ts` prova que tocar num resultado leva a `/trips/<id>`.
  - Arquivos previstos: `trip.service.ts`, `trip.service.spec.ts`, `apps/web/src/app/features/trips/trips.routes.ts`, `apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts`, `.html`, `.spec.ts`, `trips-page.html`, `trips-page.spec.ts`, `apps/web/src/styles.css`.

- [x] **Tarefa 6 — Carregar o mapa do trajeto sob demanda com `@defer`**
  - Cobre: CA10 (e o "trajeto no mapa" do CA4).
  - Teste primeiro: `trip-detail-page.spec.ts` com `DeferBlockBehavior.Manual` prova o texto de espera antes, o mapa depois de liberado e a mensagem de mapa indisponível no estado de erro, com os dados da viagem visíveis nos três; `trip-route-map.spec.ts` prova que o componente recebe a rota por `input()` e cria a camada com atribuição do OpenStreetMap (Leaflet simulado no teste).
  - Arquivos previstos: `apps/web/package.json`, `package-lock.json`, `apps/web/angular.json`, `apps/web/src/app/features/trips/trip-route-map/trip-route-map.ts`, `trip-route-map.spec.ts`, `trip-detail-page.html`, `trip-detail-page.spec.ts`, `apps/web/src/styles.css`.

- [x] **Tarefa 7 — Lembrar a última busca entre telas e ao reabrir o app**
  - Cobre: CA9.
  - Teste primeiro: `trip-search.store.spec.ts` prova que mudar `lastSearch` grava no `localStorage` (via `effect()`), que um store novo lê o valor salvo e que data passada volta como hoje; `trips-page.spec.ts` prova que só uma busca realizada é salva e que a tela abre preenchida com a última busca; `trip-detail-page.spec.ts` prova que "Voltar para a busca" volta a `/trips` com os resultados da busca guardada no store.
  - Arquivos previstos: `apps/web/src/app/core/trips/trip-search.store.ts`, `trip-search.store.spec.ts`, `trips-page.ts`, `trips-page.spec.ts`, `trip-detail-page.ts`, `trip-detail-page.html`, `trip-detail-page.spec.ts`.

## Critérios sem tarefa

