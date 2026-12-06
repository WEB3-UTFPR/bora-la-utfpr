# Parecer de Conformidade — Tarefa 7

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1, parte de "Meus veículos": a lista de veículos usa o perfil de quem entrou, não uma pessoa fixa | atendido | `apps/web/src/app/core/vehicles/vehicle.service.ts` (`activeUserId` virou um `computed` sobre `AuthService.isSignedIn`/`currentUser`). Teste: `vehicle.service.spec.ts`, "should list the vehicles of the signed-in profile, not of a fixed person" (`user-session-7`) |
| CA1, parte de "Meus veículos": o cadastro de veículo usa o perfil da sessão | atendido | `vehicle.service.ts`, `createVehicle` (`payload.userId = userId` da sessão). Teste: "should register the vehicle for the signed-in profile" (corpo do POST com `userId: 'user-session-7'`) |
| CA1, parte de "Oferecer carona": a publicação de viagem usa o perfil da sessão | atendido | `apps/web/src/app/core/trips/trip.service.ts`, `publishTrip` com `driverId()`. Teste: `trip.service.spec.ts`, corpo do POST com `driverId: 'user-session-7'` |
| CA1, parte de "Oferecer carona": a publicação de programação usa o perfil da sessão | atendido | `trip.service.ts`, `publishSchedule` (`const driverId = this.driverId()`). Teste: `TRIP_FIELDS.driverId = 'user-session-7'` nos testes de programação |
| Plano: o teste usa um perfil diferente de `user-demo-1` | atendido | `user-session-7` e `user-session-8` nos dois arquivos de spec |
| Plano: somem o `ACTIVE_DEMO_USER_ID` e o `// TODO #11` | atendido | `grep` em `apps/` (arquivos `.ts`/`.html`, fora `node_modules`) não acha nenhum dos dois |
| Plano: os testes de tela que dependiam da pessoa fixa foram ajustados | atendido | `features/vehicles/vehicles-page.spec.ts` e `features/trips/trip-form/trip-form-page.spec.ts` passam a fornecer uma sessão simulada (`SIGNED_IN_SESSION`) |
| Testes e lint rodam | atendido | `npm run test:ci`: 33 arquivos e 464 testes passaram. `ng lint`: "All files pass linting." |

Notas, sem bloqueio:
- Sem sessão, os serviços não usam ninguém no lugar: a lista fica vazia e o cadastro e as publicações recusam com erro. Não é escopo inflado: é o que sobra quando se cumpre "não uma pessoa fixa" (Decisões, linha "Portões (guards)"). Os testes de "sem sessão" mostram que não se volta para `user-demo-1`.
- Quando a sessão troca de pessoa, a lista de veículos é esvaziada antes de carregar a nova. O teste "should follow the session" cobre isso. É coerente com CA1 e CA4 (sair da conta) e não acrescenta comportamento visível que a spec não peça.
- Mandar quem tem e-mail pendente ou conta bloqueada para a busca (CA6) e o login obrigatório nas telas de motorista (CA8) não fazem parte desta tarefa. Ficam com os guards de outras tarefas.

## Apontamentos

Arquivos relevantes:
- /home/user/bora-la-utfpr/apps/web/src/app/core/vehicles/vehicle.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/vehicles/vehicle.service.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/vehicles/vehicles-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts
