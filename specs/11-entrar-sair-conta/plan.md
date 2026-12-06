# Plano — Issue #11

## Decisões técnicas

- **Regras de Angular e estilo:** as mesmas das histórias anteriores (`.agents/rules/01-angular-strict-rules.md`): standalone, Signals, `inject()`, `@if`/`@for`, Reactive Forms tipados, PrimeNG, estilos em `apps/web/src/styles.css` com tokens. Erros: só erro HTTP vira mensagem de falha do serviço; defeito interno vai para o `ErrorHandler` e a tela mostra a mensagem genérica com uma ação (padrão da US05).
- **Resumo da senha (CA10):** função `hashPassword(password, salt)` em `core/auth/password-hash.ts`, com SHA-256 da Web Crypto (`crypto.subtle.digest`) sobre `salt + senha`, devolvendo texto hexadecimal. O sal é gerado por conta (`crypto.randomUUID()`). O cadastro da US01 (`MockAuthData.createAccount`, chamado por `AuthService.signUp`) passa a gravar `passwordSalt` e `passwordHash` na conta de `mockAuthAccounts`. O perfil (`users`) não muda. `// TODO #22`.
- **Contrato do `db.json`:** `MockAuthAccount` ganha `passwordSalt`, `passwordHash` e `blockedUntil` (opcional, data ISO). Os dados de demonstração ganham três contas com senha conhecida, cada uma com seu perfil em `users`:
  - confirmada, ligada ao perfil `user-demo-1` (dono dos veículos e viagens que já existem);
  - pendente (`emailConfirmedAt: null`);
  - bloqueada (`blockedUntil` no futuro distante).

  Os e-mails e a senha comum de demonstração ficam anotados no parágrafo de apoio da US02 em `docs/architecture.md` §6 (na atualização de documentos do fim da história), não na tela.

- **Entrar (CA1, CA5, CA7):** `AuthService.signIn({ email, password, rememberMe })`:
  1. `GET /mockAuthAccounts?email=<e-mail normalizado>`;
  2. sem conta, ou resumo diferente, vira `{ code: 'INVALID_CREDENTIALS' }` com a mensagem única da spec;
  3. com conta certa, `GET /users?authUserId=<id>` e preenche `currentAccount` e `currentUser`;
  4. erro HTTP ou tempo esgotado vira `{ code: 'SIGN_IN_FAILED' }`; outro erro segue adiante sem disfarce.
- **Permissões e bloqueio (CA6):** `deriveAccountPermissions` passa a considerar o bloqueio: `blockedUntil` no futuro impede solicitar e oferecer, com o motivo da spec. Novos sinais no `AuthService`: `isSignedIn`, `isBlocked`, `canDrive` (conectado, confirmado e sem bloqueio).
- **Sessão (CA2, CA3, CA4):** `core/auth/session-store.ts` guarda `{ accountId, userId }` no `localStorage` (lembrar) ou no `sessionStorage` (não lembrar), na chave `bora-la.session`. Ao iniciar o app (`provideAppInitializer`), o `AuthService.restoreSession()` lê a chave, busca a conta e o perfil e preenche os sinais. Chave estragada, conta inexistente ou falha descartam a sessão sem erro na tela. `signOut()` limpa as duas gavetas e os sinais. A sessão nunca contém a senha nem o resumo.
- **Rota e tela (CA9, CA5, CA7):** `/auth/sign-in` (filha de `auth`) com `features/auth/sign-in/sign-in.{ts,html,spec.ts}`: formulário tipado com `email`, `password` e `rememberMe`. Depois de entrar, navega para o `returnUrl` da URL (só caminhos internos começando com `/`) ou para `/trips`.
- **Portões (CA8, CA6):** `core/auth/auth.guards.ts` com dois guards funcionais (`CanActivateFn`):
  - `signedInGuard`: sem sessão, redireciona para `/auth/sign-in?returnUrl=<destino>`;
  - `driverGuard`: conectado mas pendente ou bloqueado, redireciona para `/trips` com o aviso no `state` da navegação.

  Aplicados em `vehicles` (no `app.routes.ts`) e em `trips/new` (no `trips.routes.ts`). Os avisos de pendente (com o botão de reenvio da US01) e de bloqueado aparecem na `TripsPage`.

- **Pessoa da sessão (fecha `// TODO #11`):** `VehicleService` e `TripService` deixam de usar `ACTIVE_DEMO_USER_ID` e passam a ler o perfil de `AuthService.currentUser()`. Os testes existentes passam a preparar uma sessão com o perfil `user-demo-1`.
- **Menu (CA1, CA4):** a `Navigation` (`shared/layout/navigation`) lê o `AuthService`. Desconectado, mostra "Entrar" e "Criar conta". Conectado, mostra o primeiro nome e o botão "Sair", que chama `signOut()`, navega para `/trips` e mostra "Você saiu da sua conta.".

## Tarefas

- [x] **Tarefa 1 — Guardar o resumo da senha no cadastro e preparar as contas de demonstração**
  - Cobre: CA10 (parte do cadastro). É o passo que destrava a entrada.
  - Teste primeiro: `password-hash.spec.ts` prova que o mesmo sal e a mesma senha dão o mesmo resumo, e que senha ou sal diferentes dão outro; `mock-auth-data.spec.ts` e `auth.spec.ts` provam que o `POST /mockAuthAccounts` do cadastro leva `passwordSalt` e `passwordHash` e nunca a senha, e que o `POST /users` continua sem senha.
  - Arquivos previstos: `core/auth/password-hash.ts`, `.spec.ts`, `core/auth/auth.model.ts`, `mock-auth-data.ts`, `.spec.ts`, `auth.ts`, `auth.spec.ts`, `db.json`.
  - Ajuste técnico registrado na execução (2026-12-06): `passwordSalt` e `passwordHash` são opcionais no contrato, porque contas antigas da US01 não os têm (a spec já diz que elas não conseguem entrar; a Tarefa 2 trata a falta como credencial inválida). Como o resumo é calculado de forma assíncrona (Web Crypto), `features/auth/sign-up/sign-up.spec.ts` entra na lista só para esperar o `POST` do cadastro.

- [x] **Tarefa 2 — Entrar com e-mail e senha no serviço**
  - Cobre: CA1, CA5, CA7 (parte do serviço) e CA6 (permissões).
  - Teste primeiro: `auth.spec.ts` prova a entrada certa (sinais preenchidos), a mesma `INVALID_CREDENTIALS` para e-mail desconhecido e para senha errada, `SIGN_IN_FAILED` para falha de rede, 500 e tempo esgotado, e as permissões de conta pendente e bloqueada só com consulta de viagens.
  - Arquivos previstos: `core/auth/auth.ts`, `auth.spec.ts`, `auth.model.ts`.

- [x] **Tarefa 3 — Lembrar ou esquecer a sessão, e sair**
  - Cobre: CA2, CA3, CA4 (parte do serviço).
  - Teste primeiro: `session-store.spec.ts` e `auth.spec.ts` provam que "lembrar" grava no `localStorage` e "não lembrar" no `sessionStorage`; que `restoreSession()` recupera a pessoa; que sessão estragada ou conta inexistente é descartada sem erro; que `signOut()` limpa as duas gavetas mesmo com "lembrar"; e que a sessão gravada não tem senha nem resumo.
  - Arquivos previstos: `core/auth/session-store.ts`, `.spec.ts`, `auth.ts`, `auth.spec.ts`, `app.config.ts`.
  - Ajuste técnico registrado na execução (2026-12-06, decisão de Gabriel): `core/auth/mock-auth-data.ts` e `mock-auth-data.spec.ts` entram na lista, porque `restoreSession()` precisa buscar a conta pelo `accountId` do bilhete e a camada de dados só buscava por e-mail. Entra `findAccountById(id)` (`GET /mockAuthAccounts/:id`, 404 vira `null`), mantendo o acesso ao json-server só no `MockAuthData`.
  - Ajuste técnico registrado na triagem da rodada 1 (2026-12-06, decisão de Gabriel, `reviews/tarefa-03-decisoes-r1.md`): falha de rede, erro do servidor, tempo esgotado ou defeito interno na retomada **mantêm** o bilhete guardado; a pessoa aparece desconectada naquela abertura e volta conectada na próxima, sem precisar entrar de novo. Só chave estragada, conta inexistente ou perfil que não bate descartam a sessão. Isso substitui o "ou falha" das Decisões técnicas (Sessão).

- [x] **Tarefa 4 — Tela de entrada**
  - Cobre: CA9, CA5, CA7 (tela) e CA1 (ida depois de entrar).
  - Teste primeiro: `sign-in.spec.ts` prova as mensagens de cada campo e "Acessar plataforma" desabilitado; a mensagem única de credenciais com os campos mantidos; a mensagem de falha com nova tentativa e o botão desabilitado durante o envio; o defeito interno indo ao `ErrorHandler` com a mensagem genérica; e a ida para o `returnUrl` interno ou para `/trips`.
  - Arquivos previstos: `features/auth/sign-in/sign-in.ts`, `.html`, `.spec.ts`, `features/auth/auth.routes.ts`, `styles.css`.

- [x] **Tarefa 5 — Menu conectado e "Sair"**
  - Cobre: CA1 (menu) e CA4 (tela).
  - Teste primeiro: `navigation.spec.ts` prova "Entrar" e "Criar conta" para quem está desconectado, e o primeiro nome com "Sair" para quem está conectado; `app.spec.ts` prova que "Sair" encerra a sessão, mostra "Você saiu da sua conta." e volta o menu.
  - Arquivos previstos: `shared/layout/navigation/navigation.ts`, `.html`, `.spec.ts`, `app.spec.ts`, `features/trips/trips-page.ts`, `.html`, `.spec.ts`.

- [x] **Tarefa 6 — Portões das telas de motorista**
  - Cobre: CA8 e CA6 (tela).
  - Teste primeiro: `auth.guards.spec.ts` prova o desvio para `/auth/sign-in?returnUrl=...` sem sessão e para `/trips` com aviso quando pendente ou bloqueado; `app.spec.ts` prova, pela URL, que `/vehicles` e `/trips/new` pedem login e voltam ao destino depois de entrar; `trips-page.spec.ts` prova os avisos de pendente (com "Reenviar link de confirmação") e de bloqueado.
  - Arquivos previstos: `core/auth/auth.guards.ts`, `.spec.ts`, `app.routes.ts`, `features/trips/trips.routes.ts`, `features/trips/trips-page.ts`, `.html`, `.spec.ts`, `app.spec.ts`.

- [x] **Tarefa 7 — Veículos e viagens da pessoa que entrou**
  - Cobre: CA1 (permissões correspondentes ao meu perfil).
  - Teste primeiro: `vehicle.service.spec.ts` e `trip.service.spec.ts` provam que a lista de veículos, o cadastro de veículo e a publicação de viagem e de programação usam o perfil da sessão (um perfil diferente de `user-demo-1` no teste); some o `ACTIVE_DEMO_USER_ID` e o `// TODO #11`.
  - Arquivos previstos: `core/vehicles/vehicle.service.ts`, `.spec.ts`, `core/trips/trip.service.ts`, `.spec.ts`, e os testes de tela que dependiam da pessoa fixa.

- [x] **Tarefa 8 — Do cadastro à entrada, ponta a ponta**
  - Cobre: CA10 (inteiro) e CA2/CA3 (reabrir o app).
  - Teste primeiro: `app.spec.ts` (ou `auth.spec.ts` com o `HttpTestingController`) prova que uma conta criada pelo cadastro da US01 consegue entrar com a mesma senha; e que, ao "reabrir" o app (novo `restoreSession()` com a gaveta certa), a pessoa continua conectada só se marcou "lembrar".
  - Arquivos previstos: `app.spec.ts`, `core/auth/auth.spec.ts`.

- [x] **Tarefa 9 — Pendências do auditor final**
  - Cobre: premissa "Assume que" da spec (bloqueio lido de `blockedUntil` até a #14) e o mapa do §6 da arquitetura. Criada com o OK do Gabriel (2026-12-06) a partir do parecer NÃO PRONTO do auditor final.
  - Teste primeiro: não há comportamento novo; a verificação é `grep "TODO #14" apps/web/src` encontrar o marcador e a suíte inteira continuar verde.
  - Arquivos previstos: `core/auth/auth.model.ts` ou `core/auth/auth.ts` (marcador `// TODO #14` junto de `blockedUntil`/`activeBlockEnd`), `docs/architecture.md` (§6: `SignInPage` → `SignIn`).

## Critérios sem tarefa
