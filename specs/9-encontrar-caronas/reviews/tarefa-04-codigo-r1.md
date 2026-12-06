# Parecer de Código — Tarefa 4

**Veredito:** APONTAMENTOS

Diff lido: `git diff 6790473f5f401cf47bcd607aa12aec035d2c6340`. Ele altera trip.model.ts, trip.service.ts, trip.service.spec.ts, trips-page.ts, trips-page.html e trips-page.spec.ts. Rodei `npx ng test --watch=false` em `apps/web`: 9 arquivos e 65 testes, todos passaram.

## Apontamentos (bloqueiam)

1. **O `catchError` de `search()` transforma em "problema de conexão" qualquer erro, inclusive erro de programação, e descarta o erro original** — `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts:103` (também `:47-50` e `:74`)
   - O `catchError(toNetworkError)` fica **depois** do `map` (linhas 86-102), que faz filtro de data, `toPublicTrip`, `distanceToRouteMeters` e ordenação.
   - Qualquer exceção ali vira `{ code: 'NETWORK_ERROR', message: 'Não foi possível buscar as caronas agora. Verifique sua conexão…' }`. Isso vale para um `TypeError` por registro malformado no `db.json` ou para uma falha no cálculo geométrico.
   - `toNetworkError()` nem recebe o erro de entrada. O original se perde sem nenhum registro.
   - O mesmo vale para respostas HTTP que não são de rede, como um 404 em `/places/:id` para um local removido. Também viram "verifique sua conexão".
   - Regra violada: architecture.md §2.1, "Respostas e erros". Os Services "normalizam erros com `code`, `message`". Normalizar é converter a falha externa da fonte de dados. Não é esconder defeito interno com o rótulo de rede. Também cai no critério do revisor: "tratamento de erro que engole a falha silenciosamente".
   - Prejuízo concreto: um bug na regra de proximidade da tarefa 3, ou um registro sem `route` ou `departureAt`, aparece para o usuário como falha de conexão. O "Tentar novamente" repete o mesmo erro para sempre, e o console fica vazio. A equipe não consegue diagnosticar.
   - Para comparar, o `VehicleService` põe o `catchError` só nas chamadas HTTP (`/home/user/bora-la-utfpr/apps/web/src/app/core/vehicles/vehicle.service.ts:75`, `:140`, `:163`).
   - Correção possível: tratar só as falhas HTTP, com o `catchError` nos `http.get` antes do `forkJoin` ou filtrando `HttpErrorResponse`. Os outros erros devem ser relançados.

## Sugestões (não bloqueiam)

- **Tipo de erro duplicado.** `TripServiceError`/`TripErrorCode` (`/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.model.ts:36-42`) repetem o formato de `VehicleServiceError` (`/home/user/bora-la-utfpr/apps/web/src/app/core/vehicles/vehicle.model.ts:24-35`). É o mesmo contrato `code`/`message`/`fieldErrors` da §2.1, agora em dois tipos paralelos que podem divergir. Um tipo base comum em `core/` evitaria isso. O despacho autorizou alterar `trip.model.ts` para o tipo, por isso fica como sugestão.
- **Mensagem errada na falha da lista de locais.** `getPlaces()` (`trip.service.ts:74`) reutiliza `SEARCH_FAILED_MESSAGE` ("Não foi possível buscar as caronas…"). Na falha ao carregar os locais, a mensagem fala de uma busca que a pessoa não fez. Fica como sugestão porque o texto ainda leva a "Tentar novamente".
- **Dois padrões de recarga na mesma tela.** Em `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.ts`, os locais usam `signal` contador + `toObservable` + `switchMap` (linhas 35-50). A busca usa `Subscription` guardada e `unsubscribe()` manual, somados a `takeUntilDestroyed` (linhas 60 e 81-94). Os dois resolvem a mesma coisa: refazer a consulta e descartar a resposta antiga. A busca poderia seguir o mesmo modelo reativo dos locais, ou o inverso.
- **Teste da tela acoplado à orquestração interna do Service.** `trips-page.spec.ts`, no teste de CA7, verifica `pendingTrips.cancelled` (o `forkJoin` cancela a requisição irmã). Isso é detalhe do `TripService`, já coberto em `trip.service.spec.ts`. Se o Service passar a buscar o local e depois as viagens em sequência, o teste da tela quebra sem que o comportamento visível tenha mudado.
- **Asserção que não testa comportamento.** `expect(SEARCH_FAILED_MESSAGE).toBe('…')` em `trip.service.spec.ts` compara uma constante com o próprio literal. O texto já é verificado de fato pela tela em `trips-page.spec.ts`.

## Observações fora do escopo deste diff

- A architecture.md §2.1 prevê "interceptors funcionais para … centralizar o tratamento de erros" (ID23). Não existe nenhum interceptor em `apps/web/src/app/core/`. Cada Service repete o próprio `catchError` → `NETWORK_ERROR` (`VehicleService` antes deste diff, `TripService` agora). Candidata a Issue de manutenção.
- A URL base duplicada não foi repetida aqui, como pedido: já está em triagem na tarefa 2.
