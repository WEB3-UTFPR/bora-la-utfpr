# Parecer de Código: Tarefa 2 (Issue #7, US11), rodada 2

**Veredito:** APROVADO

Base da revisão: `git diff f472667c0215731ea3f1d9114f7e3eff088322c0`. O código muda em seis arquivos:
- `apps/web/src/app/core/rides/cancellation.service.ts` e `.spec.ts`
- `apps/web/src/app/core/rides/ride.model.ts`
- `apps/web/src/app/core/rides/ride.service.ts` e `.spec.ts`
- `apps/web/src/app/features/trips/trip-detail/trip-detail-page.spec.ts`

O diff também muda `specs/7-cancelar-compromissos/plan.md`, só na linha "Arquivos previstos", e acrescenta os pareceres e as decisões da rodada 1.

Verificações:
- `npm run test:ci`: 40 arquivos e 805 testes, todos passando. Na rodada 1 eram 804; o teste a mais é o da correção.
- `npm run lint`: "All files pass linting."
- `npx prettier --check` em `core/rides/` e no `trip-detail-page.spec.ts`: sem divergência.

## Apontamento 1 da rodada 1 (aceito): resolvido

- **Correção:** `apps/web/src/app/core/rides/ride.service.ts:234-237`. O `requestRide` agora consulta `reservations?${ownedBy}&status=confirmed`, e um comentário explica que a reserva cancelada (US11) não conta. A forma é a mesma dos outros consumidores (`ride.service.ts:396`, `ride.service.ts:552`, `trip.service.ts:395`, `cancellation.service.ts:183`).
- **Varredura do código de produção:** procurei todas as leituras de `/reservations`. Nenhuma ficou sem o filtro `status=confirmed`. A única escrita sem filtro é o `POST` de `ride.service.ts:463`, que é criação. Portanto não sobra nenhum consumidor que trate toda reserva como confirmada.
- **Teste novo:** `ride.service.spec.ts:201-214` ("should allow a new request after the passenger cancelled the reservation…"). O auxiliar `reservationsUrl` (`ride.service.spec.ts:61-63`) passou a exigir `&status=confirmed`. Sem a correção, o `expectOne` não encontra a requisição e o teste falha, então ele protege contra regressão.
- **Teste da tela:** a mudança em `trip-detail-page.spec.ts:522-524` troca só a URL esperada, como o plano prevê. Não mexe em comportamento.
- **Nada novo nas camadas:** o filtro está no Service (§2.1), a injeção continua por `inject()`, a URL base vem de `API_BASE_URL` e o erro HTTP continua indo para `toRideFailed`.

Revi o resto do diff de novo, que não mudou desde a rodada 1. Continua sem violação de camada, sem URL ou segredo no código, sem erro engolido, sem `any` e sem duplicação de regra.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

- **Sugestões da rodada 1 ainda abertas.** O usuário as recusou por foco ("só o obrigatório"), e isso continua valendo. Ficam aqui só para registro:
  - `infractionCount` conta todas as infrações, não só as do ciclo atual: `cancellation.service.ts`, no `recordInfraction`. Glossário §5.1.
  - O `AuthService.currentUser()` fica com o `infractionCount` antigo depois do `PATCH /users/{id}`.
  - `cancelReservations` usa `forkJoin` sobre uma lista, embora a reserva por pedido seja única.

  Como já disse a rodada 1, os dois primeiros itens cabem no `// TODO #14`, para que a US12 não os herde sem aviso.
- **O teste novo depende do formato da URL.** Em `ride.service.spec.ts:201-214` o `flush([])` da reserva não prova nada sozinho; quem prova a regra é a URL com `&status=confirmed` no `expectOne`. Isso segue o padrão dos outros testes de Service com `HttpTestingController` neste repositório e é aceitável com o json-server. Na migração para o Supabase (E3), esses testes vão precisar de uma reescrita, que já está prevista no `// TODO #22`.

## Observações fora do escopo deste diff

- Nenhuma.
