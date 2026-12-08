# Parecer de Código: Tarefa 7 (Issue #4, rodada 2)

**Veredito:** APROVADO

Revisei o diff `git diff --cached HEAD -- apps` (11 arquivos) contra `docs/architecture.md`. Olhei com mais atenção o que mudou desde a rodada 1: `core/rides/ride.service.ts`, `core/rides/ride.service.spec.ts`, `features/trips/trip-detail/trip-detail-page.ts` e `features/my-trips/my-trips-page.ts` / `.spec.ts`. Também conferi as decisões da rodada 1 (`specs/4-solicitar-carona/reviews/tarefa-07-decisoes-r1.md`).

O que rodei:
- Suíte inteira (`npx ng test --watch=false`): 38 arquivos e 725 testes, todos passando. São 11 testes a mais que na rodada 1, e todos vêm do novo `describe('isRideServiceError')`.
- Lint (`npx ng lint`): nenhum problema ("All files pass linting.").

## Correções da rodada 1

**A (código): reconhecedor de erro em duplicidade. Corrigido.**
- `isRideServiceError` passou a ser exportado de `apps/web/src/app/core/rides/ride.service.ts:67`. Fica na camada de dados, como pede o §2.1 ("O formato externo é convertido na camada de dados"). Segue o padrão que já existe em `isAddressServiceError`, `isRouteServiceError` e `isPublishFailedError`, todos exportados pelo `core/`.
- A lista de códigos agora é `Record<RideErrorCode, true>` (`ride.service.ts:57`). Quando um código novo entrar em `RideErrorCode` (`ride.model.ts:75`), o compilador exige que ele seja incluído aqui. Era exatamente esse o risco apontado.
- As duas telas importam a função de `core/`: `my-trips-page.ts:8` e `trip-detail-page.ts:22-26`. A cópia local de `trip-detail-page.ts` foi removida, junto com os imports que ficaram sem uso (`RideErrorCode`, `RideServiceError`).
- Procurei no repositório e não sobrou outra cópia de `RIDE_ERROR_CODES` nem de `isRideServiceError`. A regra que define o que é feature e o que é core (§3) continua respeitada: nenhuma feature importa outra.
- O comportamento não mudou. `Object.hasOwn` com a exigência de `typeof code === 'string'` equivale ao `includes` anterior, e `Object.hasOwn` é compatível com o `target` ES2022 de `apps/web/tsconfig.json`. Usar `Object.hasOwn`, e não `in`, também evita aceitar nomes herdados do protótipo, como `toString`.
- Os testes novos (`ride.service.spec.ts`, `describe('isRideServiceError')`) testam a função pelo comportamento: cada código conhecido é aceito, e são recusados código desconhecido, objeto sem mensagem, `Error`, `null` e string. Eles não dependem da forma interna da lista.

**B (conformidade): texto da situação. Corrigido.**
- O texto em `my-trips-page.ts:22` passou a ser `'awaiting-confirmation': 'Aguardando sua confirmação'`, igual ao da tabela "Situações de um pedido" da spec (`spec.md:45`). O teste em `my-trips-page.spec.ts:126` verifica esse mesmo texto.
- O comentário que justificava o texto anterior foi removido. O comentário do mapa agora cita a tabela da spec.

**Problemas novos:** nenhum. As correções não afetam rota, guard, navegação nem estilos, que estão como na rodada 1.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

- **Lista some ao recarregar** (`my-trips-page.ts:153`, `startWith` em `loadReceived()`): continua como na rodada 1. Não foi promovida na triagem e fica só como registro.
- **Lista não recarrega depois de defeito interno** (`my-trips-page.ts:118-126`): também continua como na rodada 1. Não foi promovida e fica só como registro.

## Observações fora do escopo deste diff

- **`isTripServiceError` em duplicidade** em `features/trips/trips-page.ts` e `features/trips/trip-form/trip-form-page.ts`, com critérios diferentes. Isso já existia antes desta tarefa e é candidato a uma Issue de manutenção, com a mesma solução usada aqui para `core/rides/`.
- **US08 fora da tabela do §6** do `docs/architecture.md`: ainda não há linha para `/my-trips`, `MyTripsPage`, `RideService.listReceivedRequests`/`accept`/`decline`/`isRideServiceError` e as coleções `rideRequests`/`reservations`. O usuário precisa decidir em que tarefa essa linha entra antes do PR.
