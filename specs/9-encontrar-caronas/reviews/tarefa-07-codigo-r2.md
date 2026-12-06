# Parecer de Código — Tarefa 7 (rodada 2)

**Veredito:** APROVADO

Escopo: só o diff `git diff 88418c464aebdb6ec830ae5b3ab21d341963a9e7`, que implementa o item 1 aceito em `/home/user/bora-la-utfpr/specs/9-encontrar-caronas/reviews/tarefa-07-decisoes-r1.md`. Arquivos alterados:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip-search.store.ts` (+ spec)
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts` / `.html` (+ spec)
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.ts` (+ spec)

Verificações:
- `npx ng test --watch=false`: 13 arquivos, 115 testes, todos passam.
- `npx ng lint`: nenhum erro.

Conferido contra o `docs/architecture.md`:
- O `TripDetailPage` recebe o store com `inject()`, e o rótulo vem de um `computed()` sobre o signal do store (§2 e ID10/ID15). A página não acessa o servidor.
- As duas features se comunicam por um serviço compartilhado em `core/`, sem uma feature importar a outra (§3, "Dependências").
- O template continua usando `routerLink="/trips"`. Só o texto passou a ser interpolado.
- A leitura do `localStorage` aceita dados salvos antes desta mudança: se `placeName` estiver ausente, vier vazio ou não for texto, a busca continua valendo, só sem o nome. Não há erro engolido sem aviso.
- `TripService.search(search: TripSearch)` usa só `placeId` e `direction`. O campo extra `placeName` não vaza para a requisição HTTP.
- A busca do nome em `places()` aparece só em `trips-page.ts:99`. Procurei no repositório e não há outra regra igual.
- Os testes verificam o comportamento visível: o texto e o `href` do link, e o valor salvo e lido de volta. Não dependem de detalhes internos.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- `RememberedTripSearch` está definido em `trip-search.store.ts`, enquanto os outros tipos do domínio ficam em `core/trips/trip.model.ts`. Por isso `trips-page.ts` importa o tipo do arquivo do store. Hoje isso não causa problema, mas se outro consumidor precisar do tipo, seria natural movê-lo para o `trip.model.ts`.
- O nome do local é gravado no momento da busca e não volta a ser conferido. Se o local for renomeado no `db.json`, o link do detalhe mostra o nome antigo até a próxima busca. No MVP isso é aceitável. Fica registrado só para quem for mexer nisso depois.

## Observações fora do escopo deste diff
- Nenhuma.
