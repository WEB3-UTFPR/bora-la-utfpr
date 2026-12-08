# Parecer de Conformidade — Tarefa 6 (rodada 2)

**Veredito:** APONTAMENTOS

Escopo revisado: diff no índice (`git diff --cached HEAD -- apps`), 10 arquivos (+581 / −16). Em relação à rodada 1 (8 arquivos, +546 / −11), só entraram `features/auth/sign-in/sign-in.ts` e `.spec.ts`. Os dois foram incluídos na Tarefa 6 pela decisão A (`tarefa-06-decisoes-r1.md`) e estão nos "Arquivos previstos" do plano. Os outros 8 arquivos têm a mesma contagem de linhas da rodada 1.

Testes executados:
- `sign-in.spec.ts`: 29/29 passaram
- `trip-detail-page.spec.ts`: 25/25 passaram
- suíte inteira: 37 arquivos, 699/699 passaram (eram 694 na rodada 1; os +5 são os casos novos do `sign-in.spec.ts`)
- `ng lint`: "All files pass linting."

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| **Apontamento A (r1), CA11:** quem não entrou "volta para a viagem depois de entrar", e isso vale também para conta pendente ou bloqueada, que lá vê o botão desligado com o motivo | atendido | `sign-in.ts:148-159` (`destination()`: com `returnUrl` interno, volta para ele se `canDrive()` **ou** se o endereço casa com `TRIP_DETAIL_PATH`); `sign-in.spec.ts`, teste "goes back to the trip detail in returnUrl even when the account cannot drive" (`canDrive=false`, `returnUrl=/trips/trip-1`, navega para `/trips/trip-1`). O botão desligado com o motivo, já na viagem, continua provado em `trip-detail-page.spec.ts` (`it.each` com os textos exatos de e-mail pendente e de conta suspensa). |
| Decisão A: "as demais páginas seguem a regra da US02" (sem regressão) | atendido | `sign-in.ts:29-30` (`TRIP_DETAIL_PATH` exclui `/trips/new`, `/trips/new?…`, `/trips/new/…`); `sign-in.spec.ts`, `it.each(['/vehicles', '/trips/new', '/trips/new?from=menu'])` com `canDrive=false` ainda vai para `/trips`. Os testes "CA1 — ida depois de entrar" (conta que pode dirigir) não mudaram e passam. |
| Sem regressão de segurança no `returnUrl` | atendido | `sign-in.ts:153-155` (`isInternalPath` é conferido antes da exceção da viagem); teste novo "still ignores a returnUrl that is not an internal path when the account cannot drive" (`//malicioso.example/trips/trip-1` vai para `/trips`). |
| CA1 (tela): pedido criado "Pendente", mensagem "Pedido enviado. Acompanhe a resposta em Minhas viagens.", vagas sem mudança | atendido (sem mudança desde r1) | `trip-detail-page.ts` (`onRequestRide`); `trip-detail-page.spec.ts`, "should send the request…" |
| CA9 (tela): pedido repetido barrado com "Você já tem um pedido ou reserva nesta viagem." e sem POST | atendido (sem mudança desde r1) | `trip-detail-page.spec.ts`, "should say the person already has a request…" |
| CA11: visitante levado a `/auth/sign-in?returnUrl=/trips/<id>` | atendido (sem mudança desde r1) | `trip-detail-page.spec.ts`, "should take a visitor to /auth/sign-in…" |
| CA11: pendente e bloqueado veem o botão desligado com os textos da spec | atendido (sem mudança desde r1) | `trip-detail-page.ts` (`requestButton`); `core/auth/auth.ts` |
| CA11: motorista não vê o botão na própria viagem; `driverId` não sai da camada de dados (RN28) | atendido (sem mudança desde r1) | `trip.service.ts` (`isOwnTrip`); `trip.service.spec.ts` e `trip-detail-page.spec.ts` |
| CA12 (pedir): falha informada, nada muda, nova tentativa; botão desabilitado durante o envio | atendido (sem mudança desde r1) | `trip-detail-page.spec.ts`, "should tell about a failure…" e "should disable the button…" |
| Abandono: sair sem tocar não cria nada; repetir depois de queda não duplica | atendido (sem mudança desde r1) | `httpMock.verify()`; CA9 no `RideService`; `takeUntilDestroyed` |
| Glossário do `docs/architecture.md` | atendido | Não entrou termo de domínio novo. `TRIP_DETAIL_PATH` é constante de rota. |
| Rastreabilidade do comentário com a spec | não atendido, ver apontamento B | `sign-in.ts:148-150`, `sign-in.spec.ts:358` |

## Apontamentos

B. **A correção do apontamento A cita a história errada: "US04 CA11" em vez de "US08 CA11"** — `apps/web/src/app/features/auth/sign-in/sign-in.ts:148-150` e `apps/web/src/app/features/auth/sign-in/sign-in.spec.ts:358`
   Critério violado: o CA11 da spec da Issue #4, cuja história é a **US08** ("# US08 — Solicitar uma carona e receber uma decisão"; "Fonte funcional: US08…").
   Evidência: o comentário de produção diz `// … (US04 CA11: lá vê o botão desligado com o motivo)`. O do teste diz `// US04 CA11: quem tocou em "Solicitar carona" volta para a viagem…`. No `docs/prd.md`, US04 é "Cadastrar e remover veículos" e não tem CA11. O resto do diff da tarefa cita a história certa (`trip-detail-page.ts:27,52`, `trip.service.ts:292`, `trip-detail-page.spec.ts:70,455`: "US08"). Quem rastrear a exceção da regra da US02 até a spec vai parar numa história que não existe para esse caso, e a exceção é justamente o que se defende nesta rodada. Não muda o comportamento. A gravidade é baixa.

C. **O `it.each` do caso da viagem repete o mesmo teste duas vezes com nomes que prometem estados diferentes** — `apps/web/src/app/features/auth/sign-in/sign-in.spec.ts:360-367`
   Critério violado: CA11, "pendente ou bloqueado veem o botão desligado com o motivo" depois de voltar para a viagem. O título dos casos diz que cobre "e-mail pendente" e "conta bloqueada" separadamente.
   Evidência: o parâmetro do `it.each(['e-mail pendente', 'conta bloqueada'])` não é usado no corpo (`async () => { await signInWithoutDriving('/trips/trip-1'); … }`). Os dois casos rodam a mesma coisa (`canDrive=false`) e nenhum monta uma sessão pendente ou bloqueada. A regra da tela depende só de `canDrive()`, então a asserção está correta. O que falha é a promessa do título: o teste aparece duas vezes na contagem, mas prova uma vez só. Quem prova os dois estados é o `trip-detail-page.spec.ts`. Basta um caso único com nome honesto (por exemplo, "…when the account cannot drive (pending or blocked)"), ou montar de verdade os dois estados. Não muda o comportamento. A gravidade é baixa.

> Observação para a triagem: o apontamento A foi corrigido e está provado por teste, sem regressão na regra da US02 nem na proteção do `returnUrl`. B e C não afetam o comportamento. Pela regra do §2 das regras globais, aceitar qualquer um deles nesta rodada 2 obriga o fluxo a parar e escalar. Cabe a Gabriel decidir se aceita, se recusa com justificativa ou se registra os dois para uma tarefa ou Issue de manutenção.

Arquivos revisados nesta rodada:
- `/home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-in/sign-in.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-in/sign-in.spec.ts`
- `/home/user/bora-la-utfpr/specs/4-solicitar-carona/spec.md`
- `/home/user/bora-la-utfpr/specs/4-solicitar-carona/plan.md` (Tarefa 6)
- `/home/user/bora-la-utfpr/specs/4-solicitar-carona/reviews/tarefa-06-conformidade-r1.md`, `tarefa-06-codigo-r1.md`, `tarefa-06-decisoes-r1.md`
