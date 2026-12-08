# Parecer de Conformidade — Tarefa 6

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA8: quem não entrou e abre "Meus veículos" pela URL vai para `/auth/sign-in` e, depois de entrar, volta para `/vehicles` | atendido | `apps/web/src/app/core/auth/auth.guards.ts:9-17`, `apps/web/src/app/app.routes.ts:26`; teste `apps/web/src/app/app.spec.ts:388` (passa pela tela de entrada de verdade, não só pelo serviço) |
| CA8: quem não entrou e abre "Oferecer carona" pelo menu ou pela URL vai para `/auth/sign-in` e volta para `/trips/new` | atendido | `apps/web/src/app/features/trips/trips.routes.ts:12`; teste `apps/web/src/app/app.spec.ts:410` (clica no link do menu); `auth.guards.spec.ts:58,64` cobrem a URL e o `returnUrl` com query |
| CA6 (tela): pendente ou bloqueado que tenta abrir `/vehicles` ou `/trips/new` é levado para `/trips` em vez da tela | atendido | `auth.guards.ts:23-24` (`driverGuard` usa `canDrive`); testes `auth.guards.spec.ts:74`, `app.spec.ts:438,461` (incluem `expectNone` da busca de veículos) |
| CA6 / RN03: aviso de e-mail pendente com o texto exato e o botão "Reenviar link de confirmação" (o mesmo reenvio da US01) | atendido | `apps/web/src/app/features/trips/trips-page.html:17-38`, `trips-page.ts` (`onResendConfirmation` chama `AuthService.resendConfirmation()`, o reenvio da US01 pela conta conectada); testes `trips-page.spec.ts:703,714` e o teste de falha no reenvio |
| CA6 / RN18: aviso de bloqueio "Sua conta está suspensa até DD/MM/AAAA HH:mm. Enquanto isso, você só pode consultar viagens." | atendido | `trips-page.html:10-16` (pipe `date: 'dd/MM/yyyy HH:mm'`); testes `trips-page.spec.ts:746`, `app.spec.ts:461` conferem o texto inteiro com a data formatada |
| Depois de entrar, sem endereço guardado, vai para `/trips` (o `returnUrl` só é usado por quem pode dirigir) | atendido (feito na tarefa da tela de entrada; aqui só o portão o alimenta) | `apps/web/src/app/features/auth/sign-in/sign-in.ts:148-150` |
| Troca do `user-demo-1` pelo perfil de quem entrou (CA1, parte de veículos e viagens) | fora desta tarefa (Tarefa 7) | os testes ainda esperam `vehicles?userId=user-demo-1`, como deveriam nesta tarefa |
| Escopo inflado | nada encontrado | o diff mexe só nos 8 arquivos previstos no plano |

Testes: `npm run test:ci` passou, com 33 arquivos e 458 testes. Lint: `ng lint` passou, "All files pass linting."

## Apontamentos

Nenhum.

Notas fora do veredito, para registro:
- O plano dizia que o `driverGuard` mandaria o aviso pelo `state` da navegação. A implementação faz diferente: a `TripsPage` calcula o aviso a partir dos sinais do `AuthService`. A spec só pede que a pessoa seja levada à busca "com esse aviso", e isso acontece, como mostram `app.spec.ts:438,461`. Ou seja, a implementação segue a spec, mas não segue o plano ao pé da letra.
- O título do teste em `trips-page.spec.ts:768` promete que "nenhum aviso" aparece para quem está confirmado e sem bloqueio e também para quem não entrou. O teste só verifica quem não entrou. O caso de quem está confirmado e sem bloqueio está certo no código (`emailPending` e `blockedUntil` em `trips-page.ts`), mas esse teste não o cobre. Não bloqueia, porque a spec não traz esse caso como critério próprio.
