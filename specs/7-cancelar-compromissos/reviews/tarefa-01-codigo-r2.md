# Parecer de Código: Tarefa 1 (Issue #7, US11), rodada 2

**Veredito:** APROVADO

O que fiz: li `.agents/agents/revisor-codigo.md`, `docs/architecture.md`, `.agents/rules/01-angular-strict-rules.md`, `.agents/rules/utf-rules.md` e os arquivos da rodada 1 (`tarefa-01-codigo-r1.md` e `tarefa-01-decisoes-r1.md`). Li o diff inteiro de `git diff 894bb251564a925a72377c8d7f458791ab565d1a`.
- `npm run test:ci`: os 40 arquivos e os 796 testes passaram. Na rodada 1 eram 795, e o teste novo é o do `auto-cancelled`.
- `npm run lint`: "All files pass linting."

Não alterei nenhum arquivo. Este parecer ainda não está gravado em `specs/7-cancelar-compromissos/reviews/tarefa-01-codigo-r2.md`, e gravá-lo cabe ao fluxo.

## Os dois apontamentos aceitos na rodada 1

1. **Pedido `auto-cancelled` agora dá `ALREADY_CANCELLED`: resolvido.**
   - No serviço, `apps/web/src/app/core/rides/cancellation.service.ts` (cerca da linha 97) testa `request.status === 'cancelled' || request.status === 'auto-cancelled'`. Esse teste vem antes da checagem da saída e antes da guarda de defeito para status diferente de `pending`.
   - Um teste prova o caso: "should refuse an automatically cancelled request with ALREADY_CANCELLED, without writing anything" em `cancellation.service.spec.ts`. Ele também confere que não houve nenhuma requisição além de GET.

2. **`hasDeparted` e `toRideFailed` agora são usados do `RideService`, sem cópia: resolvido.**
   - Em `apps/web/src/app/core/rides/ride.service.ts`, `toRideFailed` é exportado na linha 96 e `hasDeparted` na linha 126. A assinatura de `hasDeparted` passou a receber `{ departureAt: string }`, o que é compatível com o `TripRecord` dos dois serviços.
   - `cancellation.service.ts:14` importa as duas funções. Já não existe cópia de `hasDeparted`, `toRideFailed` nem `RIDE_FAILED_ERROR` no `CancellationService`; conferi com grep em `core/rides/`.
   - Assim, a mudança prevista na Tarefa 9 (viagem `active` ou `completed` contar como "já saiu") passa a valer para os dois serviços.

## Apontamentos (bloqueiam)

Nenhum.

Também conferi o que o diff mudou desde a rodada 1:
- A única mudança em `ride.service.ts` é a exportação das duas funções, que o apontamento 2 autorizou. O restante do arquivo não foi alterado.
- O código segue `inject()`, não usa `any` e mantém o erro normalizado com `code` e `message` (§2.1). Componente não acessa HTTP.
- `my-trips-page.ts` só ganhou uma entrada no `Record` de rótulos.
- Os itens fora do plano original (`'cancelled'` provisório em `RideRequestSituation` e o rótulo "Cancelado") estão registrados no `plan.md` como decisão do Gabriel.

## Sugestões (não bloqueiam)

As quatro primeiras repetem sugestões da rodada 1 que não foram promovidas. Ficam registradas apenas para rastreio.
- `sessionUserId` em `cancellation.service.ts` ainda repete o método de mesmo nome do `RideService`, mudando só o texto do erro.
- O cancelamento já gravado é reaproveitado sem filtrar por `isAutomatic`. Vale tratar isso antes da Tarefa 9, que cria o cancelamento automático.
- Os testes de falha de rede (`it.each` com `step: 'reading the request'`) usam o mesmo rótulo nos dois casos e só cobrem a leitura do pedido. Falha na leitura da viagem ou de `cancellations`, dentro do `forkJoin`, não tem teste.
- `expect(INVALID_REASON_MESSAGE).toBe(...)` fica dentro do `it.each` e roda 4 vezes.
- Nova: o comentário de `toRideFailed` em `ride.service.ts` diz que a função é "usada também pelo `CancellationService`". Se um terceiro serviço passar a usá-la, o comentário fica desatualizado. Para quem precisar, um módulo comum em `core/rides/` (por exemplo `ride-rules.ts`) deixaria a dependência mais clara do que importar funções soltas de um arquivo de Service. Hoje não há prejuízo concreto.

## Observações fora do escopo deste diff

- O §5.1 da arquitetura descreve `Cancellation` sem `isLate` e trata "cancelamento tardio" como classificação calculada. O §6 ainda não tem a linha da US11. Os dois precisam ser atualizados no fechamento da US11. Isso já foi dito na rodada 1 e não é Issue nova.

Arquivos relevantes:
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.service.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation-reason.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.model.ts
- /home/user/bora-la-utfpr/specs/7-cancelar-compromissos/reviews/tarefa-01-decisoes-r1.md
