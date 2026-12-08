# Parecer de Conformidade — Tarefa 6

**Veredito:** APONTAMENTOS

Escopo revisado: diff no índice (`git diff --cached HEAD -- apps`), 8 arquivos. Todos estão nos "Arquivos previstos" da Tarefa 6, já com a ampliação decidida por Gabriel (`trip.model.ts`, `trip.service.ts`/`.spec.ts` e `core/auth/auth.ts`).

Testes executados:
- `trip-detail-page.spec.ts`: 25/25 passaram
- `trip.service.spec.ts`: 60/60 passaram
- suíte inteira: 37 arquivos, 694/694 passaram
- `ng lint`: "All files pass linting."

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 (tela): pedir numa viagem disponível que não é sua cria o pedido "Pendente", mostra "Pedido enviado. Acompanhe a resposta em Minhas viagens." e as vagas não mudam | atendido | `trip-detail-page.ts` (`onRequestRide`, `RIDE_REQUESTED_MESSAGE`); `trip-detail-page.spec.ts`, teste "should send the request…" (confere o POST com `status: 'pending'`, `passengerId` da sessão, `role="status"` com o texto exato e "3 vagas disponíveis" depois do pedido) |
| CA9 (tela): pedido repetido é barrado com "Você já tem um pedido ou reserva nesta viagem." e não gera POST | atendido | `trip-detail-page.ts` (`toRideMessage`); spec, teste "should say the person already has a request…" (`expectNone` do POST e alerta com o texto) |
| CA11: visitante é levado a `/auth/sign-in` com a viagem como `returnUrl` | atendido | `trip-detail-page.ts` (`onRequestRide`, `router.navigate(['/auth/sign-in'], { queryParams: { returnUrl: this.router.url } })`); spec, teste "should take a visitor…" |
| CA11: visitante "volta para a viagem depois de entrar" | não atendido (em parte), ver apontamento A | `features/auth/sign-in/sign-in.ts:147-152` |
| CA11: e-mail pendente e conta bloqueada veem o botão desligado com o motivo (RN03), com os textos da spec | atendido | `trip-detail-page.ts` (`requestButton`, via `permissions().requestRide`); `core/auth/auth.ts:193,213`; spec, `it.each` com os textos exatos, incluindo "suspensa até 20/01/2099 12:00" |
| CA11: o motorista não vê o botão na própria viagem | atendido | `trip.service.ts` (`isOwnTrip` em `toPublicTrip`, que só vale com `isSignedIn()`); `trip-detail-page.ts` (`trip.isOwnTrip` → `null`); testes na tela e no serviço (próprio, de outra pessoa, visitante, sessão não confirmada; `driverId` continua sem aparecer na `PublicTrip`, RN28) |
| CA12 (pedir): a falha de conexão é informada, nada muda na viagem e dá para tentar de novo | atendido | spec, teste "should tell about a failure…" (erro de rede, alerta com o texto da spec, "3 vagas disponíveis", botão ligado e nova tentativa que dá certo e tira o alerta) |
| CA12 (pedir): botão desabilitado durante o envio | atendido | `requestButton` (`status === 'sending'`); spec, teste "should disable the button…" (um segundo clique não abre outra conferência: `expectOne` + `httpMock.verify()`) |
| Plano: defeito interno vai ao `ErrorHandler` com mensagem genérica | atendido | `toRideMessage`; spec, teste "should send an internal defect…" |
| Plano: fechar o `// TODO #4` de `core/auth/auth.ts` | atendido | `core/auth/auth.ts:210` |
| Plano/Tarefa 5: o detalhe trata a viagem lotada como indisponível para pedir | atendido | `requestButton` (`availableSeats === 0` → desligado com "Não há mais vagas nesta viagem."); spec, teste "on a full trip". Reaproveita uma mensagem que já está na tabela da spec, em linha com "numa viagem disponível" do CA1 e com a decisão técnica do plano. Não conta como escopo inflado. |
| Abandono: sair do detalhe sem tocar no botão não cria nada; repetir depois de queda de rede não duplica | atendido | Sem clique não sai requisição (o `httpMock.verify()` do `afterEach` prova isso). O CA9 confere antes de criar (`RideService`, Tarefa 1). `takeUntilDestroyed` corta a resposta quando a pessoa sai da tela. |
| Glossário do `docs/architecture.md` | atendido | Os termos `rideRequests`, `reservations`, `passengerId` e `tripId` estão em conformidade. `isOwnTrip` é campo de tela derivado, não é entidade nova. |

## Apontamentos

A. **Conta pendente ou bloqueada que entra pelo botão "Solicitar carona" não volta para a viagem** — `apps/web/src/app/features/auth/sign-in/sign-in.ts:147-152` (comportamento herdado da US02, acionado agora pelo novo caminho em `apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts`, `onRequestRide`)
   Critério violado: CA11, "quem não entrou é levado a `/auth/sign-in` ao tocar em 'Solicitar carona' e volta para a viagem depois de entrar; pendente ou bloqueado veem o botão desligado com o motivo". A tabela de decisões diz o mesmo: "Quem não entrou vai para `/auth/sign-in` e depois volta para a viagem. Com e-mail pendente ou conta bloqueada, o botão aparece desligado, com o motivo".
   Evidência: o `SignIn.destination()` só usa o `returnUrl` quando `this.authService.canDrive()`. Fora disso vai para `DEFAULT_DESTINATION = '/trips'`, e `sign-in.spec.ts:341` ("goes to /trips when the account cannot drive (pending or blocked), even with returnUrl") fixa esse comportamento. Resultado: o visitante com e-mail pendente ou conta bloqueada que toca em "Solicitar carona" e entra cai na busca. Ele não volta à viagem e não vê o botão desligado com o motivo que o CA11 promete. O teste da tarefa só confere o endereço de ida (`/auth/sign-in?returnUrl=/trips/trip-1`). Nenhum teste prova a volta para a viagem, nem para a conta liberada.
   Observação para a triagem: o ajuste fica em `sign-in.ts`/`.spec.ts`, fora dos arquivos previstos da Tarefa 6. Cabe ao usuário decidir se amplia a tarefa, se manda a correção para outra tarefa ou se recusa com justificativa (por exemplo, se a regra da US02 de mandar conta pendente ou bloqueada para a busca deve prevalecer). Nesse último caso, a spec do CA11 teria de ser lida assim.
