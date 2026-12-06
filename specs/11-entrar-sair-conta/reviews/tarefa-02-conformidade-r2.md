# Parecer de Conformidade — Tarefa 2 (rodada 2)

**Veredito:** APROVADO

Fontes: `specs/11-entrar-sair-conta/spec.md`, `plan.md` (Tarefa 2), `reviews/tarefa-02-decisoes-r1.md`, `reviews/tarefa-02-conformidade-r1.md` e `git diff --cached` contra a base 7f2bdf1. São 10 arquivos: `core/auth/*`, mais as importações em `confirm-email.spec.ts` e `sign-up.spec.ts`.
Testes: `cd apps/web && npx ng test --watch=false` passou com **30 arquivos e 375 testes, nenhum falhando**. Na rodada 1 eram 365; os 10 novos são 8 de `isSignedIn` e 2 de `normalizeEmail`.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Apontamento A aceito: só conta como conectado quem passou por `signIn` ou acabou de criar a própria conta | atendido. O novo sinal privado `signedInAccountId` só recebe valor em `signIn` e no ramo "created" do `signUp`. `isSignedIn` exige que `currentAccount().id` e `currentUser().authUserId` sejam essa mesma conta. Os ramos "existing-pending", `confirmEmail` e `resendConfirmation` não mexem nele. | `auth.ts:184-188, 207-215, 249, 367-369`; testes em `auth.spec.ts` no bloco "só conta como conectado quem conferiu a senha…" (8 casos: e-mail pendente com qualquer senha, pessoa conectada que cai em e-mail pendente de outra, conta criada com entrega boa e com entrega falha, confirmação sem entrada, confirmação e reenvio de outra conta com alguém conectado, confirmação da própria conta passando a liberar `canDrive`) |
| Fluxo da US01 não quebrou | atendido. Os ramos "existing-pending", "created", entrega falha, confirmação e reenvio continuam preenchendo `currentAccount` e `currentUser` como antes, e a caixa de demonstração e o reenvio continuam vendo a conta (há asserção explícita disso). As suítes de `sign-up.spec.ts` e `confirm-email.spec.ts` passam; nelas só mudou a importação do `AUTH_CLOCK`. | `auth.ts:352-404`; `auth.spec.ts` "should not sign in when the sign-up falls on a pending e-mail…" |
| CA1 (serviço): e-mail e senha certos de conta confirmada e sem bloqueio dão acesso à conta | atendido. Os sinais são preenchidos e `isSignedIn` e `canDrive` ficam verdadeiros. | `auth.ts:226-257`; teste "should sign in with the right e-mail and password…" |
| CA5: e-mail desconhecido, senha errada e conta sem resumo dão a mesma `INVALID_CREDENTIALS` | atendido, sem mudança desde a rodada 1 | `auth.spec.ts:986` |
| CA7 (serviço): falha de rede, erro 500 e tempo esgotado (15 s) viram `SIGN_IN_FAILED` sem preencher os sinais | atendido. O `tap` que preenche os sinais e o novo `map` para o perfil ficam depois do `timeout` e antes do `catchError`, então o comportamento é o mesmo. | `auth.ts:245-256`; `auth.spec.ts:1018, 1041, 1062` |
| CA6 (permissões): conta pendente ou bloqueada só pode consultar viagens | atendido. `canDrive` agora também exige a entrada conferida, e os testes de bloqueio vencido, ausente ou nulo passaram a entrar de verdade com `signInAs` em vez de forçar `currentUser`. | `auth.ts:216-219`; `auth.spec.ts:1104-1180` |
| RN18 / decisão "Conta bloqueada": mensagem com a data em DD/MM/AAAA HH:mm, no horário local | atendido. O apontamento C trocou a formatação para `formatDate(..., 'dd/MM/yyyy HH:mm', 'en-US')`, um padrão só numérico que não depende do idioma. Os testes conferem a mensagem exata: "20/12/2026 18:30" e "05/01/2027 08:07". | `auth.ts:149`; `auth.spec.ts:1119, 1175` |
| Apontamento B: a tela não recebe a conta crua | atendido. `signIn` devolve `Observable<User>`, `SignInResult` foi removido do modelo, e o teste confere que o resultado não contém o resumo nem o sal. | `auth.ts:254-255`; `auth.model.ts`; `auth.spec.ts` (teste CA1) |
| Apontamento D: comentário do `activeBlockEnd` | atendido. O texto agora descreve corretamente quando o bloqueio é reavaliado. | `auth.ts:191-193` |
| Apontamento E: `AUTH_CLOCK` em arquivo próprio | atendido. O token está em `auth-clock.ts`, sem cópia restante em `mock-auth-data.ts`. | `core/auth/auth-clock.ts` |
| Apontamento F: uma única `normalizeEmail` | atendido. Não sobrou nenhum `trim().toLowerCase()` fora de `normalize-email.ts` no código de produção, e a função tem teste próprio. | `core/auth/normalize-email.ts`, `.spec.ts` |
| CA10 (parte da entrada): nada da senha sai do serviço | atendido | teste CA1 |
| Escopo | sem inflação. A única coisa nova além dos apontamentos A a F é a do próprio A. | — |

## Apontamentos

(nenhum)

## Observações para o usuário (sem reprovar)
- **Repetição do cadastro depois de resultado incerto:** quando o cadastro é repetido depois de um `UNKNOWN_OUTCOME` e a conta já tinha sido gravada, `registerOrReconcileAccount` devolve "existing-pending", porque encontra a conta pelo `registrationId`. Nesse caso a pessoa que acabou de criar a própria conta não fica conectada. A spec não exige que alguém fique conectado depois do cadastro, então isso não fere nenhum critério. Ela pode entrar normalmente pela `/auth/sign-in`.
- **Pessoa conectada que abre o cadastro:** se ela digitar um e-mail pendente de outra pessoa, perde a conexão (`isSignedIn` passa a falso), porque o fluxo da US01 sobrescreve o perfil. Há um teste para isso e é o comportamento seguro. A spec não trata esse caso.

Arquivos relevantes:
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth-clock.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/normalize-email.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.model.ts
- /home/user/bora-la-utfpr/specs/11-entrar-sair-conta/spec.md

Nenhum arquivo foi alterado nesta revisão. O parecer ainda precisa ser gravado pelo fluxo em `specs/11-entrar-sair-conta/reviews/tarefa-02-conformidade-r2.md`.
