# Parecer de Conformidade — Tarefa 2

**Veredito:** APROVADO

Testes rodados com `npx ng test --watch=false`: 33 arquivos, 502 testes, todos passando. Só a parte de serviço foi avaliada. Telas e o fluxo completo ficam para as Tarefas 3 a 5.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA2 (serviço): troca a senha, marca o link como usado e não conecta a pessoa | atendido | `apps/web/src/app/core/auth/mock-auth-data.ts` (`savePasswordReset`: um único PATCH com apenas `passwordSalt`, `passwordHash` e `passwordResetLinks`, com o link como `used`); `apps/web/src/app/core/auth/auth.ts` (`resetPassword` devolve `'reset'` e não mexe na sessão). Testes: `auth.spec.ts` "single PATCH, without signing in" (confere as chaves do corpo, o sal novo, o resumo novo, que a senha não aparece em texto claro e que `isSignedIn`, `currentUser` e o storage ficam vazios); `mock-auth-data.spec.ts` "savePasswordReset" (preserva o link `used` anterior e marca só o do token) |
| CA3 (serviço): a nova senha entra, a antiga é recusada com "E-mail ou senha incorretos.", e e-mail pendente ou bloqueio continuam | atendido | `auth.spec.ts` "should let the new password in and refuse the old one…": `signIn` com a senha antiga dá `INVALID_CREDENTIALS` com a mensagem; com a nova, entra com `isEmailConfirmed()` falso e `isBlocked()` verdadeiro. O PATCH não leva `emailConfirmedAt` nem `blockedUntil` (as chaves do corpo são conferidas com igualdade exata) |
| CA4 (serviço): link inválido, expirado (1 h ou mais), substituído ou usado impede a troca | atendido | `mock-auth-data.ts` (`findUsablePasswordResetLink`: só aceita `active` com `now < expiresAt`; token vazio dá `null` sem chamar o servidor); `checkPasswordResetToken` e `resetPassword` em `auth.ts`. Testes: desconhecido, `superseded`, `used`, exatamente 1 h e mais de 1 h dão `invalid`/`null`; `resetPassword` com link inválido não faz POST nem PATCH (`expectNoWrites`). `resetPassword` volta a conferir o link antes de gravar (caso "expired with the screen open") |
| CA6 (falha ao salvar): informa e preserva a senha anterior, com nova tentativa possível | atendido | `auth.ts` (`createResetFailedError` com o texto exato da spec). Testes: um 500 no PATCH vira `RESET_FAILED` e a nova tentativa resolve `reset`; falha no GET (500 e status 0) vira `RESET_FAILED` sem gravar nada. Manter os campos preenchidos e o botão desabilitado é da Tarefa 4 |
| CA9 (serviço): a resposta não chega (conexão caiu ou tempo esgotado), então o serviço não afirma sucesso nem falha | atendido | `auth.ts` (status 0 no PATCH ou `TimeoutError` de 15 s viram `RESET_UNKNOWN`, com o texto exato da spec). Testes: status 0 no PATCH, e tempo esgotado aos 15 s (aos 14 s ainda não houve erro), com o PATCH cancelado |
| "A troca da senha e a marcação do link como usado são gravadas juntas" (Abandono no meio) | atendido | Senha e marcação do link vão no mesmo PATCH em `savePasswordReset` |
| CA1, CA5, CA7, CA8 | fora desta tarefa | Tarefa 1 (já concluída) e Tarefas 3, 4 e 5 |

## Apontamentos

Nenhum. O diff não traz nada além do que o plano pede, e os textos de erro batem exatamente com a tabela "Mensagens exibidas" da spec.

Observação, não é apontamento: se o tempo esgotar ainda durante o GET, antes do PATCH, o resultado também é `RESET_UNKNOWN`. A spec não proíbe isso, e a orientação ao usuário fica no lado seguro, porque não afirma sucesso nem falha. Fica registrado só para a sua triagem, caso prefira `RESET_FAILED` nesse trecho.

Arquivos revisados:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.model.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.spec.ts`
- Spec: `/home/user/bora-la-utfpr/specs/15-redefinir-senha/spec.md`
