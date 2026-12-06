# Parecer de Código: Tarefa 4

**Veredito:** APROVADO

Revisei o diff do stage (`git diff --cached`, base b05b5e1) com `docs/architecture.md` como régua. Rodei `cd apps/web && npx ng test --watch=false`: 16 arquivos e 161 testes, todos passando. Não alterei nenhum arquivo. Não rodei o lint (`npx ng lint`), porque o despacho só autoriza diff e testes.

## Apontamentos (bloqueiam)

Nenhum.

O diff segue as regras da arquitetura nos pontos que conferi:
- **Camadas (§2.1, ID15):** a tela usa só o `RouteService`, injetado por `inject()`. O `HttpClient` fica no service, e a URL vem do `API_BASE_URL`.
- **Erros (§2.1):** o service devolve um erro normalizado `{ code: 'ROUTE_FAILED', message }`. Só `HttpErrorResponse` vira esse erro. O `catchError` vem antes do `map`, então um defeito na conversão continua visível como defeito.
- **Nada engolido em silêncio:** na tela, `toRouteMessage` manda o defeito inesperado ao `ErrorHandler`, como já faz `trips-page.ts`.
- **Estado e template:** signals e `computed`, `@if` no template, PrimeNG.
- **Preparação para a E3:** o `TODO #22` marca a troca pela Edge Function do OpenRouteService.

Os dois apontamentos da Tarefa 3 que estão em triagem não se repetem neste código. A nova assinatura `merge(direction, placeId).valueChanges` só chama `resetRoute()` e não tem passo que possa lançar erro. Nenhum teste novo exige `TypeError`.

## Sugestões (não bloqueiam)

- **O campus é identificado de dois jeitos diferentes.** `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/route.service.ts:11` cria `CAMPUS_PLACE_ID = 'place-utfpr'`. Já `trip-form-page.ts:47` e `:201` reconhecem o campus pelo nome (`CAMPUS_NAME`) para tirá-lo da lista de pontos. Se o nome mudar no `db.json` ou no Supabase da E3, o filtro deixa o campus aparecer como ponto escolhível, mas a rota continua funcionando. Isso resultaria numa rota "do campus ao campus". O filtro do nome já existia antes deste diff, por isso fica como sugestão: com o `CAMPUS_PLACE_ID` disponível, filtrar por id deixaria uma única fonte da verdade.
- **A assinatura de `calculateRoute` não tem `takeUntilDestroyed`** (`trip-form-page.ts:319`). `trips-page.ts` usa `.pipe(takeUntilDestroyed(this.destroyRef))` no mesmo tipo de assinatura. Se a pessoa sair da tela durante o cálculo, a requisição não é cancelada e os callbacks rodam num componente já destruído. Num defeito, o `ErrorHandler` reportaria o erro de uma tela que nem existe mais. O efeito é pequeno hoje, mas é bom manter o padrão do repositório.
- **Os testes de "defeito interno" dependem de `flush(null)` quebrar a conversão.** Isso aparece em `route.service.spec.ts` ("should not disguise an internal defect…") e no último teste de `trip-form-page.spec.ts`. O acoplamento é bem menor que o da Tarefa 3, porque não exigem `TypeError`. Mesmo assim, se alguém validar o formato da resposta (por exemplo, tratar um corpo vazio como falha da fonte), os dois quebram sem que o comportamento real tenha piorado. No teste da tela, simular o service com um erro qualquer, sem passar pelo HTTP, prova o mesmo ponto sem esse acoplamento.
- **`RouteServiceError` está em `route.service.ts`.** No resto do repositório os tipos de erro moram no arquivo de modelo: `AddressServiceError` em `address.model.ts` e `TripServiceError` em `trip.model.ts`. Seguir esse padrão ajuda quem for procurar o contrato.
- **Duas fontes reativas para o mesmo campo.** `isCalculateRouteDisabled` lê `placeId` via `formEvents()`, enquanto `routeSummary` usa o novo signal `placeId` (`toSignal`). Usar o signal `placeId` nos dois simplifica.
- **A rota é descartada mesmo sem mudança real.** O `merge` responde a qualquer emissão de `valueChanges`, inclusive um `setValue` com o mesmo valor. Hoje nada faz isso depois do cálculo, mas um `patchValue` futuro que inclua `direction` ou `placeId`, talvez na Tarefa 5, descartaria a rota sem necessidade. Um `distinctUntilChanged` por controle evitaria isso.

## Observações fora do escopo deste diff

- `trip-form-page.ts:201` reconhece o campus por `place.name !== CAMPUS_NAME`. É código anterior a este diff e pode virar Issue de manutenção junto com a primeira sugestão.

Arquivos revisados:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/route.service.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/route.service.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.html`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts`
