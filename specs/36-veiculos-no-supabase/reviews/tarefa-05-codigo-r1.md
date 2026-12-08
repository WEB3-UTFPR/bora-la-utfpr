# Parecer de Código — Tarefa 5

**Veredito:** APROVADO

Testes: os 3 arquivos passaram (122 testes). `npm run lint` não acusou nada.

## Apontamentos (bloqueiam)
Nenhum.

O diff segue o `docs/architecture.md`:
- **§4:** o resolver é funcional e busca pelo `TripService`. A `resolvedTrip` chega como `input()`, via `withComponentInputBinding`.
- **§2.1:** o componente não acessa o `HttpClient`. O erro novo `TRIP_NOT_FOUND` é normalizado no Service com `code` e `message` em português.
- **Uso do código existente:** o resolver reaproveita o `isTripServiceError` que já é exportado por `core/trips/trip.service.ts`, sem duplicá-lo.
- **Rota de destino:** a rota `not-found` existe em `apps/web/src/app/app.routes.ts:37`.

## Sugestões (não bloqueiam)
- **Busca duplicada quando o resolver devolve `null`:** `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip.resolver.ts:18-24`. Para viagem cancelada, lotada ou que já saiu, o resolver já tem o `TRIP_UNAVAILABLE`, mas o descarta. A tela então refaz o `GET /trips/:id` só para recuperar o mesmo erro. O comportamento segue o texto da tarefa ("devolve `null`"). Mesmo assim, entregar o erro à tela evitaria uma requisição a cada abertura de viagem indisponível e deixaria os testes mais simples (hoje eles respondem o mesmo GET duas vezes).
- **Engolir qualquer erro:** o `catchError` do resolver transforma em `null` também erros que não são `TripServiceError`. Isso não é silencioso, porque a tela refaz a consulta e mostra a falha. Ainda assim, vale deixar essa intenção explícita no comentário.
- **§6 do `docs/architecture.md`:** a linha da US07 para `/trips/:tripId` ainda não menciona o `tripResolver` nem a ida à 404. Se nenhuma tarefa posterior atualizar o documento, fica a pendência.
- **`stabilize()` em `/home/user/bora-la-utfpr/apps/web/src/app/app.spec.ts`:** o laço `while (!stable)` não tem limite próprio. Hoje ele depende do `whenStable` acabar resolvendo, então um travamento faria o teste esperar até o timeout do Vitest, em vez de falhar com uma mensagem clara.

## Observações fora do escopo deste diff
- O `isTripServiceError` está duplicado localmente em `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.ts:66` e `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts:103`, embora a versão exportada exista em `core/trips/trip.service.ts:265`. É candidata a Issue de manutenção.
