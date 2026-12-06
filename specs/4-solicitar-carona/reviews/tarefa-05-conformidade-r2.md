# Parecer de Conformidade — Tarefa 5 (Issue #4, rodada 2)

**Veredito:** APROVADO

Escopo revisado: `git diff --cached HEAD -- apps`, com 5 arquivos: `core/trips/trip.service.ts`, `trip.service.spec.ts`, `features/trips/trips-page.spec.ts`, `trip-detail/trip-detail-page.spec.ts` e `trip-form/trip-form-page.spec.ts`. São os arquivos previstos no texto da Tarefa 5 no `plan.md`, já ajustado depois da rodada 1. Nas três specs de tela, a mudança só responde à nova consulta `GET /reservations`. Nenhuma asserção foi acrescentada ou removida.

Insumos:
- `specs/4-solicitar-carona/spec.md` (`status: aprovada`)
- `plan.md`, Tarefa 5: "viagem sem vaga some da busca, mas continua abrindo no detalhe com 0 vagas"
- `reviews/tarefa-05-conformidade-r1.md`, `tarefa-05-codigo-r1.md` e `tarefa-05-decisoes-r1.md` (A aceito)

Verificação executada:
- `npx ng test --watch=false`: 37 arquivos e 679 testes passaram. O total é igual ao da rodada 1 porque o teste "should report a trip with every seat reserved as unavailable" foi trocado pelo teste de abertura com 0 vagas.
- `npx ng lint`: "All files pass linting."

## Apontamento A (rodada 1): corrigido

- `getPublicTrip` não tem mais o `switchMap` que lançava `UNAVAILABLE_ERROR` quando as vagas zeravam. Agora a viagem `scheduled` e futura é sempre devolvida, com `availableSeats` calculado. Um comentário explica que a viagem lotada continua abrindo para o passageiro confirmado (CA10) e que só a busca a tira (RN27). Ver `apps/web/src/app/core/trips/trip.service.ts:388-395`.
- O teste novo "should still open a trip with every seat reserved in the detail, with 0 seats (CA3, CA10)" (`apps/web/src/app/core/trips/trip.service.spec.ts:599`) usa 3 vagas oferecidas e 3 reservas confirmadas. Ele verifica que não há erro, que o `id` está certo e que `availableSeats` é 0. A asserção prova o comportamento pedido.
- Não houve regressão na tela. O detalhe mostra as vagas com `i18nPlural` (`trip-detail-page.ts:73-75`, `trip-detail-page.html:31`), então 0 vira "0 vagas disponíveis", sem quebrar a página.
- A busca continua tirando a viagem lotada (`trip.service.ts`, `.filter((trip) => trip.availableSeats > 0)`). O teste `trip.service.spec.ts:433` continua cobrindo isso.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA3: na busca, a reserva confirmada ocupa vaga (oferecidas − confirmadas), numa consulta só | atendido | `trip.service.ts` (`search`, `countByTrip`, `toPublicTrip`); teste `trip.service.spec.ts:397` |
| CA3: no detalhe, as vagas disponíveis caem uma unidade por reserva confirmada | atendido | `trip.service.ts:388-395`; teste `trip.service.spec.ts:577` |
| CA1 / RN08: pedidos pendentes não descontam vaga (filtro `status=confirmed`, sem leitura de `rideRequests`) | atendido | `trip.service.ts` (`confirmedReservations`); testes `trip.service.spec.ts:420` e `:588` |
| RN27 / "Vagas na busca": viagem lotada some da busca | atendido | `trip.service.ts` (filtro `availableSeats > 0` em `search`); teste `trip.service.spec.ts:433` |
| Plano, Tarefa 5 ajustada / CA10: viagem lotada continua abrindo no detalhe com 0 vagas | atendido (corrige A) | `trip.service.ts:388-395`; teste `trip.service.spec.ts:599` |
| Fechar o `// TODO #4` do `TripService` | atendido. A linha foi removida no diff. | `trip.service.ts` (`toPublicTrip`) |
| Abandono / falha de rede ao contar reservas: vira a falha normalizada e permite nova tentativa | atendido | `trip.service.ts` (`confirmedReservations` com `translateHttpError`); testes `trip.service.spec.ts:454` (500 na busca) e `:623` (`ProgressEvent` no detalhe) |
| Viagem já indisponível (cancelada) não consulta reservas e continua indisponível | atendido (sem regressão) | teste `trip.service.spec.ts:611` |
| Substituto do json-server marcado com `// TODO #22` | atendido pela marcação que já existe na classe | `trip.service.ts` (cabeçalho da classe) |
| Glossário (`Reservation`) | atendido. O código usa o modelo `Reservation` de `core/rides/ride.model.ts`. | `trip.service.ts` (import) |
| Placa e cor para o passageiro confirmado (CA10, exibição) | fora desta tarefa (Tarefa 9) | — |

## Apontamentos

Nenhum.

Arquivos relevantes:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts`
- `/home/user/bora-la-utfpr/specs/4-solicitar-carona/plan.md` (Tarefa 5, linha 47)
