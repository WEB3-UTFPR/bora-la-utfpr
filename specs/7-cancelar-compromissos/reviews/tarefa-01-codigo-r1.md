# Parecer de Código — Tarefa 1 (Issue #7, US11)

**Veredito:** COM APONTAMENTOS (1 bloqueante)

Como verifiquei: li `docs/architecture.md`, `.agents/rules/01-angular-strict-rules.md` e as "Decisões técnicas" do `plan.md`. Li o diff inteiro de `git diff 894bb25` (11 arquivos) e comparei os trechos com `core/rides/ride.service.ts`. `npm run test:ci` passou: 40 arquivos, 795 testes. `npm run lint` passou: "All files pass linting." Não alterei nenhum arquivo. O parecer ainda precisa ser gravado em `specs/7-cancelar-compromissos/reviews/tarefa-01-codigo-r1.md`, e isso cabe ao fluxo.

## Apontamentos (bloqueiam)

1. **A regra "a viagem já saiu" e a conversão de erro HTTP em `RIDE_FAILED` foram copiadas do `RideService`, não reaproveitadas.**
   - `apps/web/src/app/core/rides/cancellation.service.ts:60-62` (`hasDeparted`) é idêntico a `apps/web/src/app/core/rides/ride.service.ts:124-126`.
   - `cancellation.service.ts:29` e `:56-58` (`RIDE_FAILED_ERROR`, `toRideFailed`) são cópias de `ride.service.ts:68` e `:95-97`.
   - O arquivo já importa `RIDE_CLOCK`, `RIDE_FAILED_MESSAGE` e `TRIP_DEPARTED_MESSAGE` de `ride.service.ts`. Ou seja, compartilha as mensagens, mas copia as regras que decidem quando usá-las.

   Regra violada: o critério do revisor "duplicação de regra que já existe em outro lugar do repo". O §2.1 da arquitetura ("Respostas e erros") diz que os Services normalizam erros num padrão único e que a regra de conversão fica na camada de dados. Como está, essa regra existe em duas cópias que podem se separar.

   Prejuízo concreto: a Tarefa 9 do mesmo plano manda o `RideService` tratar viagem `active` ou `completed` como "já saiu". Se isso for feito só no `RideService`, o que é o natural porque a Tarefa 9 só prevê `ride.service.ts`, o `CancellationService` vai continuar aceitando cancelar pedido de viagem `active` com saída marcada no futuro. Os dois serviços passam a responder diferente ao CA11 sem nenhum teste falhar. O mesmo vale para `toRideFailed`: qualquer ajuste em "o que vira RIDE_FAILED" precisa ser feito nos dois lugares.

   Caminho sugerido, a decidir pelo implementador: exportar `hasDeparted` e `toRideFailed` de um módulo comum em `core/rides/`, ou do próprio `ride.service.ts`, e importar nos dois serviços.

## Sugestões (não bloqueiam)

- **`sessionUserId`** em `cancellation.service.ts:80-86` repete `ride.service.ts:187-193`, mudando só o texto do erro. Pode ir para o mesmo módulo comum, ou para um método do `AuthService`.
- **Reaproveitamento do cancelamento** em `cancellation.service.ts:133`: qualquer registro achado em `cancellations?rideRequestId=` é reaproveitado, sem conferir `isAutomatic`. Hoje não há problema, porque o automático só nasce na Tarefa 9 e deixa o pedido `auto-cancelled`. Vale filtrar por `isAutomatic: false`, ou explicar no comentário, antes da Tarefa 9 para não esquecer.
- **Testes de falha de rede** (`cancellation.service.spec.ts`, `it.each` com `step: 'reading the request'`): os dois casos usam o mesmo rótulo e só cobrem a leitura do pedido. Falta um caso de falha na leitura da viagem ou de `cancellations` dentro do `forkJoin`. O `catchError` cobre esse caminho, mas nenhum teste o prova.
- **Assert de mensagem repetido:** `expect(INVALID_REASON_MESSAGE).toBe(...)` dentro do `it.each` roda 4 vezes. Ficaria melhor num teste só.
- **Glossário desatualizado:** o §5.1 da arquitetura descreve `Cancellation` sem `isLate` e trata "cancelamento tardio" como classificação calculada (linha 304). O plano aprovado decidiu gravar `isLate` (`cancellation.model.ts`). Não bloqueia porque o plano foi aprovado, mas o glossário e o §6 precisam ser atualizados no fechamento da US11, senão a arquitetura passa a contradizer o `db.json`.

## Observações fora do escopo deste diff

- Nenhuma candidata nova a Issue de manutenção. A dívida `// TODO #7` do `RideService` (`seatRefusal`/`tripRefusal`) já está prevista na Tarefa 9.

Arquivos relevantes:
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.service.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.model.ts
- /home/user/bora-la-utfpr/docs/architecture.md
