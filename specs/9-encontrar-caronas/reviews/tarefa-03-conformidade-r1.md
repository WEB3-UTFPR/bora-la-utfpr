# Parecer de Conformidade — Tarefa 3

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA2: na ida, a proximidade é medida a partir do local de embarque; na volta, a partir do local de desembarque | atendido. O local escolhido no campo, que é o de embarque na ida e o de desembarque na volta, é medido até o ponto mais próximo da rota, como pede a linha "Proximidade" da spec. | `apps/web/src/app/core/trips/trip.service.ts:27-34`, teste `trip.service.spec.ts` "drop-off place on the way back" |
| CA2: o rótulo muda conforme o sentido ("Onde você embarca" / "Onde você desce") | atendido. O rótulo muda tanto pelo `model()` do componente pai quanto pelo controle do formulário. | `apps/web/src/app/features/trips/trip-search-form/trip-search-form.ts:43-45`, `trip-search-form.html:21`, 2 testes em `trip-search-form.spec.ts` |
| CA3: rotas a até 100 m aparecem primeiro, com o selo "Passa perto de você" | atendido. Usa `<=` 100 m (`NEARBY_LIMIT_METERS`). Os testes cobrem os casos de 99 m e 102 m de cada lado do limite. | `apps/web/src/app/core/trips/geo.ts:2`, `trip.service.ts:33`, `apps/web/src/app/features/trips/trips-page.html:16-18`, teste CA3 em `trips-page.spec.ts` |
| CA3: em seguida vêm as mais distantes, em ordem crescente de distância | atendido. A ordenação é por `distanceMeters`. O teste embaralha 6 rotas e confere a ordem e o `isNearby` de cada uma. | `trip.service.ts:83-84`, teste CA3 em `trip.service.spec.ts` |
| Distância em linha reta até o ponto mais próximo da rota (decisão "Proximidade") | atendido. Calcula por haversine até o ponto mais próximo de cada segmento. Os testes cobrem: ponto sobre um vértice, ponto entre vértices, cerca de 100 m, ponto longe, rota com um só ponto e rota vazia. | `apps/web/src/app/core/trips/geo.ts:51-62`, `geo.spec.ts` |
| CA1/CA5 (Tarefa 2) continuam valendo depois da mudança | atendido. Os testes anteriores foram ajustados para a nova chamada `GET /places/:id` e continuam provando o filtro e a ausência de campos privados. | `trip.service.spec.ts`, `trips-page.spec.ts` |
| CA6/CA7 (vazio e erro) | fora desta tarefa (Tarefa 4) | — |

Testes: `npx ng test --watch=false` passou: 9 arquivos, 58 testes, nenhuma falha.

O `TripSearchResult` em `trip.model.ts` segue o formato descrito nas Decisões técnicas do plano. Não encontrei escopo além do que a spec pede, e os termos novos (`distanceMeters`, `isNearby`, `route`) não conflitam com o glossário do `docs/architecture.md`.

Observação, que não é apontamento: a busca agora faz também `GET /places/:id` (`forkJoin` em `trip.service.ts:62-68`) para obter as coordenadas do local. O plano citava só `GET /trips?direction=...`. Isso não viola nenhum critério. Se essa chamada falhar, a busca inteira falha; tratar isso cabe à Tarefa 4 (CA7), que deve cobrir esse caminho também.

## Apontamentos

