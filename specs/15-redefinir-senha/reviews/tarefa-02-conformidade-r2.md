# Parecer de Conformidade — Tarefa 2 (rodada 2)

**Veredito:** APROVADO

Diff lido: `git diff adead6448f28e7d7ce48eb18e2ca1d2999dfb88c -- apps`. São 5 arquivos em `apps/web/src/app/core/auth/`. Rodei `npx ng test --watch=false`: 33 arquivos e 505 testes, todos passaram. Na rodada 1 eram 502, e os 3 testes novos são os da conferência do link. Só olhei a parte de serviço. As telas ficam para as Tarefas 3 a 5.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA2 (serviço): troca a senha, marca o link como usado e não conecta a pessoa | atendido | `mock-auth-data.ts:343` (`savePasswordReset`: um único PATCH só com `passwordSalt`, `passwordHash` e `passwordResetLinks`, com o link como `used`). `auth.ts:480` devolve `'reset'` sem mexer na sessão. Testes: `auth.spec.ts:2210` e seguintes conferem as chaves exatas do corpo, o sal novo, o resumo recalculado e que a senha não aparece no corpo. Também conferem que a sessão e o storage ficam vazios. `mock-auth-data.spec.ts:1028` |
| CA3 (serviço): a nova senha entra, a antiga é recusada com "E-mail ou senha incorretos." e o e-mail pendente ou o bloqueio continuam | atendido | O teste de CA3 em `auth.spec.ts` (dentro de `describe('resetPassword')`) mostra: com a senha antiga, `signIn` dá `INVALID_CREDENTIALS`; com a nova, entra, e `isEmailConfirmed()` continua falso e `isBlocked()` continua verdadeiro. O PATCH não leva `emailConfirmedAt` nem `blockedUntil` |
| CA4 (serviço): link inválido, expirado (1 h ou mais), substituído ou usado impede a troca | atendido | `mock-auth-data.ts:313` só aceita link `active` com `now < expiresAt`. `auth.ts:458` e `auth.ts:480`. Testes: `auth.spec.ts:2126` (token desconhecido, `superseded`, `used`, exatamente 1 h e token vazio sem chamar o servidor) e `mock-auth-data.spec.ts:932`. Com link inválido, `resetPassword` não grava nada (`expectNoWrites`) |
| CA6 (falha ao salvar): o sistema avisa, a senha anterior continua valendo e dá para tentar de novo | atendido | `auth.ts:106`, com o texto exato da spec. Testes: `auth.spec.ts:2291` (erro 500 no PATCH, depois uma nova tentativa que dá `reset`) e `auth.spec.ts:2307` (falha antes do PATCH, sem gravar nada) |
| CA9 (serviço): conexão caída ou tempo esgotado sem afirmar sucesso nem falha | atendido | `auth.ts:114`, com o texto exato da spec. Status 0 no PATCH ou `TimeoutError` de 15 s viram `RESET_UNKNOWN`. Os testes cobrem os dois casos |
| Ajuste da triagem r1: `checkPasswordResetToken` com tempo limite de 15 s, e erro HTTP ou tempo esgotado viram `RESET_CHECK_FAILED` com a mensagem definida por Gabriel | atendido | `auth.ts:458` (`timeout(RESET_CHECK_TIMEOUT_MS)` mais `catchError` só para `HttpErrorResponse` e `TimeoutError`) e `auth.ts:99`, cujo texto é igual ao de `tarefa-02-decisoes-r1.md`. Testes em `auth.spec.ts:2126` e seguintes: erro 500 e status 0 dão `RESET_CHECK_FAILED` sem gravar nada. Aos 14.999 ms ainda não há erro; aos 15.000 ms sai `RESET_CHECK_FAILED` e o GET é cancelado. Um defeito interno passa sem disfarce |
| "A troca da senha e a marcação do link como usado são gravadas juntas" (seção Abandono no meio) | atendido | Senha e link vão no mesmo PATCH, em `savePasswordReset` |
| CA1, CA5, CA7, CA8 | fora desta tarefa | A Tarefa 1 já foi concluída; o resto fica para as Tarefas 3 a 5 |

## Apontamentos

Nenhum. Em relação à rodada 1, o diff só acrescenta o que a triagem aceitou. Não encontrei nada fora do escopo.

Observação, não é apontamento: a mensagem "Não foi possível conferir o link agora. Verifique sua conexão e tente de novo." está registrada só no `plan.md` (linha do ajuste da Tarefa 2) e em `reviews/tarefa-02-decisoes-r1.md`. Ela não aparece na tabela "Mensagens exibidas" do `spec.md`. Se Gabriel quiser que a spec continue sendo a fonte de todos os textos da tela, isso pode ser acrescentado antes da Tarefa 4, que é a que mostra essa mensagem. Ele decide.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.model.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.spec.ts
- Spec: /home/user/bora-la-utfpr/specs/15-redefinir-senha/spec.md
- Decisão r1: /home/user/bora-la-utfpr/specs/15-redefinir-senha/reviews/tarefa-02-decisoes-r1.md
