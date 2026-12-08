# Parecer de Código: Tarefa 5 (Issue #4, rodada 2)

**Veredito:** APROVADO

Régua: `/home/user/bora-la-utfpr/docs/architecture.md`. Diff avaliado: `git diff --cached HEAD -- apps`. São os mesmos 5 arquivos da rodada 1: `core/trips/trip.service.ts` e `.spec.ts`, `features/trips/trips-page.spec.ts`, `trip-detail/trip-detail-page.spec.ts` e `trip-form/trip-form-page.spec.ts`. Também li `tarefa-05-codigo-r1.md`, `tarefa-05-conformidade-r1.md`, `tarefa-05-decisoes-r1.md` e o texto atual da Tarefa 5 em `specs/4-solicitar-carona/plan.md`. Esse texto já foi ajustado: a viagem lotada "continua abrindo no detalhe com 0 vagas".

O que rodei:
- `npx ng test --watch=false`: 37 arquivos de teste e 679 testes, todos passaram.
- `npx ng lint`: "All files pass linting."

## Correção do apontamento A (conformidade, aceito na rodada 1)

A correção está bem feita e não trouxe problema novo.

- Saiu de `getPublicTrip` o segundo `switchMap`, que lançava `UNAVAILABLE_ERROR` quando `availableSeats` chegava a 0. Agora, se a viagem está disponível pelo `isAvailable`, o detalhe consulta as reservas e devolve `toPublicTrip(record, reservations.length)`, sem impor limite de vagas (`trip.service.ts`, bloco de `getPublicTrip`). Um comentário no código explica por quê: o passageiro confirmado precisa ver o detalhe (CA10), e só a busca esconde a viagem lotada (RN27). Esse comentário protege a decisão contra uma "correção" futura.
- A busca não mudou: o filtro `trip.availableSeats > 0` continua só no `search`. A regra "lotada some da busca" ficou só na busca, e o detalhe ficou livre dela.
- O teste que fixava o comportamento antigo ("should report a trip with every seat reserved as unavailable") foi trocado por "should still open a trip with every seat reserved in the detail, with 0 seats (CA3, CA10)". O novo teste verifica que não há erro, que o `id` vem certo e que `availableSeats` é 0. Não sobrou nenhuma asserção do comportamento rejeitado.
- O `Math.max(..., 0)` de `toPublicTrip` ficou mais importante, porque agora o detalhe mostra o valor ao usuário. Com ele, um dado inconsistente aparece como "0 vagas disponíveis", e não como um número negativo. Pelo mapa `seatsLabel` (`trip-detail-page.ts:73-76`), 0 cai em `other` e vira "0 vagas disponíveis", que é legível. Nada a corrigir.
- Continuam valendo os demais pontos que aprovei na rodada 1:
  - camadas (§2.1): a contagem fica só no `TripService`, e nenhuma tela chama o `HttpClient`;
  - erros normalizados por `translateHttpError` para `SEARCH_FAILED_ERROR`, com teste nos dois caminhos;
  - consulta única com `tripId:in=` e sem N+1;
  - nenhuma consulta de reservas para viagem já indisponível, verificada por teste com `expectNone`;
  - `API_BASE_URL` sem URL fixa no código, e ids passados por `encodeURIComponent`;
  - `// TODO #4` removido.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

- **Linha em branco faltando (já citada na rodada 1):** em `apps/web/src/app/core/trips/trip.service.spec.ts`, falta uma linha em branco antes de `it('should subtract the confirmed reservations from the offered seats in the detail (CA3)'`, logo depois do `});` do teste de NETWORK_ERROR que já existia. É só estilo.
- **Sugestões da rodada 1 que não foram promovidas e continuam válidas, sem mudança:** a cópia de `idsFilter` (`trip.service.ts` e `ride.service.ts`), a regra de "vaga ocupada" calculada em dois Services e o filtro passado como texto em `confirmedReservations(tripFilter: string)`. Repito só para registro.

## Observações fora do escopo deste diff

- **Para a Tarefa 6:** o detalhe agora pode abrir uma viagem com `availableSeats === 0`. Quando o botão "Solicitar carona" for criado, a tarefa precisa decidir se ele fica desligado ou oculto nesse caso, ou se o pedido vai até o `RideService` e a recusa chega por lá. Sem isso, um visitante pode pedir vaga numa viagem lotada pela tela. Isso cabe à conformidade da Tarefa 6 e não é defeito desta tarefa.
- **Continuam abertas desde a rodada 1:**
  - O §6 do `docs/architecture.md` ainda não registra `GET /reservations?tripId(:in)=…&status=confirmed`.
  - `isAvailable` (exige `offeredSeats > 0`) e o filtro de vagas restantes da busca são duas definições de "disponível" no mesmo arquivo. É candidata a Issue de manutenção.

Arquivos relevantes:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts` (`seatsLabel` para 0 vagas)
- `/home/user/bora-la-utfpr/specs/4-solicitar-carona/reviews/tarefa-05-decisoes-r1.md`
