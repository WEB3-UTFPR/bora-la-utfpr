# Parecer de Código: Tarefa 4 (rodada 2)

**Veredito:** APROVADO

Li o diff gerado por `git diff fa1ade6ff3ff3d24fde80afa0a0cac8e23509ac2`. Ele altera seis arquivos:
- `apps/web/src/app/core/trips/trip.model.ts`
- `apps/web/src/app/core/trips/trip.service.ts`
- `apps/web/src/app/core/trips/trip.service.spec.ts`
- `apps/web/src/app/features/trips/trips-page.ts`
- `apps/web/src/app/features/trips/trips-page.html`
- `apps/web/src/app/features/trips/trips-page.spec.ts`

Rodei `npx ng test --watch=false` em `apps/web`: 13 arquivos e 108 testes. 104 passaram e 4 falharam. As 4 falhas estão todas em `trip-route-map.spec.ts`, que é o teste instável do mapa da T6, já tratado. Nenhuma falha vem deste diff.

## O apontamento aceito em r1 foi corrigido

- **O `catchError` saiu de depois do `map`.** Agora cada `http.get` de `search()` e `getPlaces()` tem o seu `catchError`. Uma exceção no filtro, na distância ou na ordenação não vira mais `NETWORK_ERROR`. O teste "should let an error that is not HTTP pass through untouched" comprova isso.
- **Só `HttpErrorResponse` é traduzido.** `translateHttpError` relança qualquer outro erro sem alterar. Isso segue a §2.1 do architecture.md: o Service converte só a falha da fonte de dados.
- **Um 404 em `/places/:id` agora vira `PLACE_UNAVAILABLE`,** com mensagem própria, e não mais "verifique sua conexão".
- **A tela não esconde mais o defeito.** Um erro que não vem do Service vai para o `ErrorHandler` e aparece uma mensagem genérica. Não fica mais nenhum `catch` silencioso.
- **O detalhe da viagem não mudou de comportamento.** `getPublicTrip` passou a usar os mesmos dois helpers no lugar do antigo `toTripDetailError`, com o mesmo resultado. Assim não ficou uma segunda regra igual.
- **A sugestão de r1 sobre a mensagem da lista de locais também foi atendida.** Agora existe `PLACES_FAILED_MESSAGE`.

## Sugestões (não bloqueiam)

- **A checagem do tipo de erro olha só a forma do objeto.** É `isTripServiceError` em `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.ts:35-37`: `'code' in error && 'message' in error`. Um `DOMException` também tem `code` e `message`. Ele seria tratado como erro do Service: a tela mostraria o texto em inglês e o erro não chegaria ao `ErrorHandler`. Hoje nada no fluxo do Service lança `DOMException`, por isso não bloqueia. Conferir também `typeof error.code === 'string'`, ou comparar com os códigos de `TripErrorCode`, fecharia essa brecha.
- **Os testes de erro que não é HTTP dependem de um detalhe interno.** Estão em `trip.service.spec.ts` e `trips-page.spec.ts`. Eles provocam o `TypeError` mandando `route: null`, o que funciona só porque o cálculo de distância lê a rota sem conferir. Se um dia o Service passar a validar ou descartar registros malformados, esses testes quebram sem que a regra testada tenha mudado. No `trips-page.spec.ts`, simular o erro como já faz o teste de `getPlaces`, com `vi.spyOn(...).mockReturnValue(throwError(...))`, deixaria o teste da tela independente do Service.
- **Um teste compara uma constante com o próprio texto.** `expect(PLACE_UNAVAILABLE_MESSAGE).toBe('…')` e `expect(PLACES_FAILED_MESSAGE).toBe('…')` repetem o padrão que r1 já tinha apontado como sugestão. O texto já é verificado na tela.
- **O local removido continua na lista.** Depois de um `PLACE_UNAVAILABLE`, a lista de locais não é recarregada. A pessoa recebe "Escolha outro local", mas o local removido continua disponível para escolher. Quem decide se isso importa para a spec é o revisor de conformidade. Fica registrado aqui só como aviso. O mesmo vale para o novo código `PLACE_UNAVAILABLE`: o revisor de conformidade deve confirmar se ele cabe no CA7 da spec.

## Observações fora do escopo deste diff

- **Sem interceptor de erros.** Continua valendo a observação de r1: a §2.1 do architecture.md prevê um interceptor funcional para centralizar o tratamento de erros, e ele não existe. `translateHttpError`/`notFoundOr` ficaram dentro de `trip.service.ts`, enquanto o `VehicleService` tem a própria tradução. Isso pode virar uma Issue de manutenção.
- **Mensagem de busca no detalhe da viagem.** `getPublicTrip` usa `SEARCH_FAILED_MESSAGE` ("Não foi possível buscar as caronas…") quando falha ao carregar o detalhe de uma viagem, que não é uma busca. Isso já existia antes deste diff.
