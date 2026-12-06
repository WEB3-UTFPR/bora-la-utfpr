# Parecer de Conformidade — Tarefa 7

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA9: a última busca (local, sentido e data) fica salva no navegador | atendido | `apps/web/src/app/core/trips/trip-search.store.ts:54-60` (`effect()` grava em `bora-la:last-trip-search`); teste em `trip-search.store.spec.ts` ("should save the last search in localStorage...") |
| CA9: ao fechar e reabrir o app, o formulário volta preenchido | atendido | `trip-search.store.ts:51` (o signal começa com `readSavedSearch()`); `apps/web/src/app/features/trips/trips-page.ts:33-37` (o formulário abre com o valor do store); testes "should read the saved search when a new store starts" e "should open filled with the last search and show its results again" |
| CA9: se a data salva já passou, volta como hoje | atendido | `trip-search.store.ts:36-40`; teste "should bring a saved date that already passed back as today" (o valor salvo é 2099-01-10 e o resultado esperado é 2099-01-15) |
| CA9: abrir o detalhe e voltar faz o formulário voltar preenchido com a última busca | atendido | O store é `providedIn: 'root'`, e o construtor de `trips-page.ts:73-77` refaz a busca lembrada. Teste em `trip-detail-page.spec.ts` ("should go back to /trips with the results..."): navega de verdade pelas rotas, clica em "Voltar para a busca", confere que a URL é `/trips`, que os resultados aparecem e que a data é a da busca guardada |
| Abandono no meio: só uma busca realizada vira filtro lembrado | atendido | `trips-page.ts:95-96` (o store só é gravado dentro de `runSearch`); testes "should not remember a search that was filled but never submitted" (store null e localStorage vazio) e "should remember the search once it is submitted" |
| A tarefa prevê alterar `trip-detail-page.ts/.html` | atendido sem alteração | O link "Voltar para a busca" já apontava para `/trips` e o store é root. O teste do detalhe comprova o comportamento, então não faltou nada |

Os testes rodam e passam: 12 arquivos e 100 testes (`npx ng test --watch=false`).

## Apontamentos

