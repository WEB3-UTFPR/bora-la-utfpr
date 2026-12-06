# Parecer de Código: Tarefa 2 (rodada 2)

**Veredito:** APROVADO

Revisei o diff do stage (`git diff --cached`, base 5b4ed76) com `docs/architecture.md` como régua e li as decisões e os pareceres r1. Rodei `cd apps/web && npx ng test --watch=false`: 16 arquivos e 182 testes, todos passando. Não alterei nenhum arquivo.

**Apontamento 1 r1 (falha ao carregar pontos, sem mensagem clara e sem nova tentativa): corrigido.**
- Em `apps/web/src/app/features/trips/trip-form/trip-form-page.ts`, o `catchError` agora fica dentro do `switchMap` interno. A falha não encerra mais o fluxo, e o `placesReload` (signal + `toObservable`) refaz a busca. O padrão é o mesmo de `features/trips/trips-page.ts:55-66`.
- `toPlacesMessage` mostra a mensagem do erro normalizado. Qualquer outro erro vai para o `ErrorHandler` e vira `UNEXPECTED_PLACES_ERROR_MESSAGE`. Como `placesError` agora é `string`, deixa de existir o caso "sem `message` → nada aparece".
- O template mostra o `p-message` e o botão "Carregar pontos de novo" dentro de `role="alert"`, com `@if`. Um sucesso depois da falha limpa a mensagem (`tap(() => this.placesError.set(null))`).
- Os testes cobrem as duas falhas, a de HTTP e o defeito injetado no `TripService`. Também cobrem a recuperação pelo botão. Eles verificam o comportamento visível e não detalhes internos.

**Apontamento 2 r1 (teste de "Publicar desabilitado com erro" que não falhava): corrigido.** Agora o teste calcula a rota, confirma que "Publicar" fica habilitado, troca o veículo para provocar o erro de vagas e confirma que a rota continua lá e o botão volta a desabilitar. O teste falharia se o erro não estivesse ligado ao botão.

**Defeito novo:** não encontrei nenhum.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)
- **O mesmo nome de constante com textos diferentes.** `UNEXPECTED_PLACES_ERROR_MESSAGE` é exportada por `trips-page.ts:25` e por `trip-form-page.ts:59`, cada uma com seu próprio texto. Hoje nada importa as duas ao mesmo tempo. Mas um import automático da IDE pode puxar a errada, e o teste continuaria passando se fixasse o texto da outra tela. Um nome específico, como `UNEXPECTED_FORM_PLACES_ERROR_MESSAGE`, evita isso.
- **O helper `reloadPlaces` do spec tem um efeito escondido.** Em `trip-form-page.spec.ts`, ele também faz `placeId.setValue('place-centro')`. As asserções seguintes dependem disso para o `p-select` mostrar "Praça Cleve", mas o nome do helper não indica a troca. Deixar o `setValue` no corpo de cada teste torna a prova mais legível.

## Observações fora do escopo deste diff
- O diff copia `isTripServiceError` para `trip-form-page.ts:71`, igual ao de `trips-page.ts:34`. Isso já está coberto pela Issue de manutenção do guard único em `core/`, então não conto como apontamento aqui.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/styles.css
