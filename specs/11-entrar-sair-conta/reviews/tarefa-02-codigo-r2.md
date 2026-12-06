# Parecer de Código: Tarefa 2, Issue #11 (US02), rodada 2

**Veredito:** APROVADO

Diff revisado: `git diff --cached` sobre a base 7f2bdf1. São 10 arquivos staged em `apps/web/src/app/core/auth/` e em dois specs de `features/auth/`. A régua foi o `docs/architecture.md`.

Verificação em `apps/web`:
- `npx ng test --watch=false`: 30 arquivos e 375 testes passaram. Na rodada 1 eram 29 arquivos e 365 testes.
- `npx ng lint`: "All files pass linting".

Fora de stage só está `specs/11-entrar-sair-conta/reviews/tarefa-02-decisoes-r1.md`, que é o arquivo de triagem. Ele não entrou na análise.

## Conferência dos pontos aceitos na rodada 1

- **A. `isSignedIn`: corrigido.** O sinal privado `signedInAccountId` (`auth.ts:188`) só recebe valor em dois lugares: no `tap` do `signIn` (`:249`) e no ramo "created" do `signUp` (`:369`). O `isSignedIn` (`:208-215`) só fica verdadeiro quando conta, perfil e id conferido são da mesma pessoa. Assim, o ramo "existing-pending", o `confirmEmail` e o `resendConfirmation` por token não conectam ninguém. Eles também não misturam o perfil conectado com a conta de outra pessoa. O `canDrive` depende de `isSignedIn`, então herda a correção. Há 8 testes novos que cobrem esses caminhos pelo comportamento público, sem ler o sinal privado.
- **B. `signIn` devolve só o `User`: corrigido.** `SignInResult` saiu de `auth.model.ts` e não sobrou nenhuma referência no repositório. O `map(({ user }) => user)` (`auth.ts:254`) fica depois do `tap` e antes do `catchError`, a ordem certa. O teste confirma que o retorno não contém o resumo nem o sal da senha.
- **C. `formatDate`: corrigido.** `padTwoDigits` e `formatLocalDateTime` foram removidos. O `formatDate(blockedUntil, 'dd/MM/yyyy HH:mm', 'en-US')` (`auth.ts:149`) usa o mesmo mecanismo do `DatePipe`. O teste do horário local continua passando.
- **D. Comentário do `activeBlockEnd`: corrigido.** O texto (`auth.ts:191-193`) agora diz que o bloqueio é avaliado "na primeira leitura depois da troca de conta" e repete a limitação de aba aberta.
- **E. `AUTH_CLOCK`: corrigido.** O token mora agora em `core/auth/auth-clock.ts`. `auth.ts`, `mock-auth-data.ts` e os três specs importam de lá, e nenhuma importação antiga sobrou.
- **F. `normalizeEmail`: corrigido.** A função única fica em `core/auth/normalize-email.ts` e tem spec próprio. Um grep confirma que `trim().toLowerCase()` só aparece nela. Ela substituiu as cinco cópias: `signIn`, `signUp`, `createAccount`, `findAccountByEmail` e `registerOrReconcileAccount`, nos dois lados da comparação.

Nada novo fere a arquitetura:
- O HTTP continua só no `MockAuthData` (§2.1).
- O estado continua em `signal` e `computed` (§2).
- A injeção continua por `inject()`.
- Não entrou segredo nem URL nova.
- Os erros continuam no formato `{ code, message }`.
- `core/` não importa nenhuma feature (§3).

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

1. **`signedInAccountId` recebe valor antes do resto do estado da sessão** (`auth.ts:369`).
   - No ramo "created", o id é gravado antes do envio da confirmação. `currentAccount` e `currentUser` só são gravados depois, em três lugares diferentes (`:373-374`, `:388-389` e `:401-402`).
   - Se o `timeout(SIGN_UP_TIMEOUT_MS)` disparar durante o `sendConfirmationMessage`, o id fica apontando para a conta nova, mas a conta e o perfil continuam os anteriores. Na prática, quem estava conectado deixa de estar sem que nada indique isso.
   - O `isSignedIn` continua correto, porque exige os três ids iguais, então não há defeito visível hoje.
   - Mesmo assim, gravar os três sinais juntos num só método privado (por exemplo, `startSession(account, user)`) evita estados intermediários. Também deixa um único ponto a trocar na E3.
2. **Pequena assimetria na retomada do cadastro (CA12).**
   - Situação: a conta foi gravada, mas a resposta se perdeu (`UNKNOWN_OUTCOME` no `createAccount`). A nova tentativa cai em "existing-pending" e não conecta a pessoa, embora a conta seja dela, com o mesmo `registrationId`.
   - Se o tempo esgota depois do "created", a retomada conecta, porque o id já tinha sido gravado.
   - Isso é mais regra de negócio do que arquitetura. Vale o revisor de conformidade olhar, ou registrar na spec.
3. **`signedInAccountId` nunca volta a `null`.** Hoje isso não causa problema, porque o `isSignedIn` compara os ids. O `signOut` precisa zerar esse sinal junto com `currentAccount` e `currentUser`, se ele for de uma tarefa seguinte.
4. **O nome do mock nos testes ficou estreito** (`auth.spec.ts:885-916`). O objeto `signInData` agora também simula `registerOrReconcileAccount`, `confirmEmail` e as funções de reenvio. Um nome como `authDataMock` diria melhor o que ele é. É só legibilidade.

## Observações fora do escopo deste diff

Estes itens vêm da rodada 1 e o diff não mexeu neles.
- `AUTH_API_URL` (`mock-auth-data.ts`) repete `'http://localhost:3000'` em vez de usar o `API_BASE_URL` de `core/api/`.
- `registerOrReconcileAccount` e `reconcileUserForAccount` buscam a coleção inteira e filtram no navegador, embora `findAccountByEmail` e `findUserByAuthUserId` já existam.
- `currentAccount` continua sendo um `signal` público e gravável, com o tipo `MockAuthAccount`, que traz o resumo da senha, o sal e os tokens. Qualquer componente pode ler ou alterar esse valor. Vale uma Issue para expor só leitura (`asReadonly()`) e uma projeção sem credenciais antes da E3.
- `crypto.subtle` só existe em contexto seguro. Ao testar o PWA pelo IP da rede local sem HTTPS, o cadastro e a entrada falham.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.model.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth-clock.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/normalize-email.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/normalize-email.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/confirm-email/confirm-email.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-up/sign-up.spec.ts

O fluxo ainda precisa gravar este parecer em `specs/11-entrar-sair-conta/reviews/tarefa-02-codigo-r2.md`. Como sou somente leitura, não criei o arquivo.
