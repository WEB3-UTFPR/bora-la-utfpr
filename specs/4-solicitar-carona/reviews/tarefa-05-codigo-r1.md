# Parecer de Código — Tarefa 5 (Issue #4, rodada 1)

**Veredito:** APROVADO

Régua: `/home/user/bora-la-utfpr/docs/architecture.md`. Diff avaliado: `git diff --cached HEAD -- apps` (5 arquivos: `core/trips/trip.service.ts` e `.spec.ts`, `features/trips/trips-page.spec.ts`, `trip-detail/trip-detail-page.spec.ts` e `trip-form/trip-form-page.spec.ts`). Os três specs de tela são os que o usuário autorizou ampliar. Neles, a mudança se limita a responder à nova consulta `GET /reservations`, como a Tarefa 5 prevê.

Verificação executada:
- `npx ng test --watch=false`: 37 arquivos e 679 testes passaram.
- `npx ng lint`: "All files pass linting."

## Apontamentos (bloqueiam)

Nenhum.

O que conferi contra o `architecture.md`:
- **Camadas (§2.1, "Componente não fala com o servidor"):** a contagem de reservas fica toda no `TripService`, e nenhuma tela passou a chamar o `HttpClient`. `core/trips` importa só o tipo `Reservation` de `core/rides/ride.model.ts`. Importar `core/` a partir de `core/` é permitido (§3), e `ride.service.ts` não importa `trip.service.ts`, então não há dependência circular.
- **Respostas e erros (§2.1):** uma falha ao consultar `/reservations` vira `SEARCH_FAILED_ERROR` (`NETWORK_ERROR`) pelo `translateHttpError` que já existia. Erros que não vêm do HTTP seguem adiante sem disfarce, e nenhuma falha é engolida. Os dois caminhos de falha têm teste: 500 na busca e `ProgressEvent` no detalhe.
- **Contrato consumido pelas telas:** `PublicTrip` e `TripSearchResult` não mudaram de forma. Só o valor de `availableSeats` passou a ser calculado, o que preserva a troca da E3 restrita aos Services.
- **Assíncrono (§2.1, RxJS nos Services):** a troca `map` → `switchMap`, o atalho `of([])` sem candidatas e uma única consulta `tripId:in=` para todas as candidatas estão corretos e sem N+1. No detalhe, uma viagem já indisponível não dispara a consulta de reservas, e há teste com `expectNone` para isso.
- **Sem segredo nem URL fixa:** a base continua vindo de `API_BASE_URL`, e os ids são codificados com `encodeURIComponent`, também com teste.
- **`// TODO #4`:** foi removido, e a regra que ele adiava foi implementada.
- **Testes:** as asserções usam a URL da consulta ao json-server, que é o contrato da camada de dados. É o mesmo padrão `HttpTestingController` que o restante do repositório já usa, então não conta como acoplamento a detalhe interno.

## Sugestões (não bloqueiam)

- **`idsFilter` copiado de outro arquivo:** `apps/web/src/app/core/trips/trip.service.ts:276-279` é cópia literal, com o mesmo comentário, de `apps/web/src/app/core/rides/ride.service.ts:63-66`. Classifiquei como sugestão, não como "duplicação de regra", porque é um utilitário de montagem de URL do json-server, não uma regra de negócio. As duas cópias já estão marcadas para reescrita na E3 (`// TODO #22`). Se a codificação de filtros `campo:in=` mudar antes disso, as duas cópias podem ficar diferentes. Um utilitário único em `core/api/` resolveria.
- **Regra de vaga ocupada em dois Services:** a busca e o detalhe calculam "oferecidas − reservas confirmadas" em `trip.service.ts` (`toPublicTrip`, `countByTrip` e a consulta `status=confirmed`). O aceite calcula o mesmo em `ride.service.ts` (`seatRefusal`, com `loadForDecision` fazendo a mesma consulta `reservations?tripId=…&status=confirmed`). Hoje os dois cálculos dão o mesmo resultado. Quando a US11 introduzir reservas canceladas, porém, os dois lugares terão de mudar juntos. Se só um mudar, a busca pode mostrar uma vaga que o aceite recusa como "lotada", ou o contrário. Vale registrar essa dependência no `TODO #22` ou concentrar a definição de vaga ocupada num só lugar.
- **Filtro passado como texto:** `confirmedReservations(tripFilter: string)` (`trip.service.ts`, método privado novo) recebe um trecho de query montado por quem chama (`tripId:in=…` ou `tripId=…`). Receber a lista de ids e montar o filtro dentro do método deixaria a fronteira mais segura, porque quem chama não precisaria lembrar de codificar os ids.
- **`Math.max(..., 0)` em `toPublicTrip`:** esconde um dado inconsistente (mais reservas confirmadas do que vagas oferecidas) mostrando 0. O comportamento visível está certo, porque a viagem some da busca e vira indisponível no detalhe. Ainda assim, um comentário dizendo que o limite é intencional evitaria que alguém o remova depois.
- **Teste de pedido pendente fraco:** "should not subtract pending requests" (busca e detalhe) só prova que `rideRequests` não é consultado e que, sem reservas, as vagas ficam intactas. Uma variante em que a resposta de `/reservations` não traz o pedido pendente, enquanto existe outro pedido pendente para a mesma viagem, deixaria a intenção (RN08) mais explícita. Isso é para o revisor de conformidade avaliar. Aqui é só observação de legibilidade.
- **Linha em branco faltando:** em `trip.service.spec.ts`, entre o `it` de NETWORK_ERROR já existente e o novo `it('should subtract the confirmed reservations ... in the detail (CA3)')`, falta uma linha em branco. É só estilo, e o Prettier/lint não acusou.

## Observações fora do escopo deste diff

- `docs/architecture.md` §6 ainda não registra a nova consulta `GET /reservations?tripId(:in)=…&status=confirmed` feita por `TripService.search` e `TripService.getPublicTrip`. A coluna "Dados (MVP)" da US07 cita só `places` e `trips`. A atualização deve entrar quando a US08 for documentada, provavelmente no fechamento da Issue, e não é defeito desta tarefa.
- `isAvailable` (`trip.service.ts:267-274`, código anterior ao diff) continua exigindo `offeredSeats > 0` e agora convive com a nova verificação de vagas restantes. Não há defeito, mas as duas condições de "disponível" ficaram em lugares diferentes do mesmo arquivo. Candidata a uma pequena Issue de manutenção, se a equipe quiser concentrá-las.

Arquivos relevantes:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts` (cópia de `idsFilter` e `seatRefusal`)
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts`
