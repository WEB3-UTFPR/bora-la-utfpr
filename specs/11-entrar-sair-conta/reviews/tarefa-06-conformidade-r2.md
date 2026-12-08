A Tarefa 6 está aprovada na rodada 2. A correção aceita na r1 foi aplicada, testes e lint passam, e nenhum critério da spec regrediu.

# Parecer de Conformidade — Tarefa 6 (rodada 2)

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA8: quem não entrou e abre `/vehicles` pela URL vai para `/auth/sign-in?returnUrl=%2Fvehicles` e, depois de entrar, volta para `/vehicles` | atendido | `apps/web/src/app/core/auth/auth.guards.ts` (`signedInGuard`), `apps/web/src/app/app.routes.ts` (`canActivate`). O teste em `app.spec.ts` ("driver screens gate") passa pela tela de entrada de verdade e não só pelo serviço. |
| CA8: quem não entrou e escolhe "Oferecer carona" no menu, ou abre `/trips/new`, vai para a tela de entrada e volta para `/trips/new` | atendido | `apps/web/src/app/features/trips/trips.routes.ts`. O teste em `app.spec.ts` clica no link do menu. Em `auth.guards.spec.ts`, o `returnUrl` guarda o endereço inteiro, com query. |
| CA6 (tela): quem está pendente ou bloqueado e tenta abrir `/vehicles` ou `/trips/new` vai para `/trips` em vez da tela | atendido | `auth.guards.ts` (`driverGuard` usa `canDrive`). Os testes estão em `auth.guards.spec.ts` e em `app.spec.ts`, os dois casos com `expectNone` da busca de veículos. |
| CA6 / RN03: aviso de e-mail pendente com o texto exato da spec e o botão "Reenviar link de confirmação" (o mesmo reenvio da US01) | atendido | O texto vem de `apps/web/src/app/core/auth/auth.ts` (`PENDING_EMAIL_NOTICE` em `accountNotice`). O template está em `trips-page.html` e o reenvio é `onResendConfirmation`, que chama `AuthService.resendConfirmation()`. Os testes em `trips-page.spec.ts` cobrem o aviso, o envio e a falha com nova tentativa. |
| CA6 / RN18: aviso de bloqueio "Sua conta está suspensa até DD/MM/AAAA HH:mm. Enquanto isso, você só pode consultar viagens." | atendido | O texto agora tem uma fonte só: `describeBlock` em `auth.ts`, usado por `deriveAccountPermissions` e por `accountNotice`. A tela apenas mostra `notice.message`. `trips-page.spec.ts` confere que `accountNotice().message === permissions().offerRide.reason` e o texto com a data formatada. `app.spec.ts` confere o texto inteiro pela navegação. |
| Bloqueio prevalece sobre e-mail pendente | atendido | Em `accountNotice`, `activeBlockEnd()` é avaliado antes de `isEmailConfirmed()`. O teste "should show only the blocked notice when the account is both pending and blocked" cobre isso. |
| Apontamento aceito na r1 (a tela repetia o texto e a regra do bloqueio) | corrigido | A `TripsPage` não monta mais a mensagem nem decide quem prevalece: lê `authService.accountNotice`. No código de produção, o texto do aviso pendente só aparece em `auth.ts:152`. |
| Troca do `user-demo-1` pelo perfil de quem entrou | fora desta tarefa (Tarefa 7) | Os testes ainda esperam `vehicles?userId=user-demo-1`, o que é correto por enquanto. |
| Escopo inflado | nada encontrado | Os 8 arquivos previstos no plano mais `core/auth/auth.ts`. A mudança em `auth.ts` é a correção aceita na r1 (`tarefa-06-decisoes-r1.md`) e só expõe o que a spec já pedia. Não há comportamento novo além dos avisos de CA6. |

Testes: `npm run test:ci` passou (33 arquivos, 458 testes). Lint: `npx ng lint` em `apps/web` deu "All files pass linting."

## Apontamentos

Nenhum.

Nota que não afeta o veredito: o teste `trips-page.spec.ts` "should not show any notice to a confirmed, unblocked person or to who has not signed in" só monta o caso de quem não entrou. Na r1 isso ficou como sugestão opcional não promovida pelo usuário. O código cobre o caso confirmado e sem bloqueio, porque `accountNotice` devolve `null` quando `isEmailConfirmed()` é verdadeiro e não há bloqueio.

Arquivos relevantes:
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.guards.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/app.spec.ts
