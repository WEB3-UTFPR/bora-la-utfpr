# Parecer de Código — Tarefa 3

**Veredito:** APONTAMENTOS

Rodei os testes de `sign-up.spec.ts` e os 19 passaram.

## Apontamentos (bloqueiam)

1. **O `catchError` do `signUp` trata defeito interno como falha de conexão.** Fica em `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts`, no fim do `signUp` (cerca da linha 655):
   ```ts
   catchError((error: unknown) =>
     throwError(() => (isAuthError(error) ? error : createSignUpFailedError())),
   ),
   ```
   Qualquer erro que não seja `AuthError` vira `NETWORK_ERROR`, inclusive um `TypeError` vindo de `loadProfile`, `toAccount` ou `startSupabaseSession`. Neste mesmo arquivo já existe a regra oposta: `isServiceFailure` e `normalizeSignInError` (linhas 75–86), com o comentário "Só falha do serviço vira SIGN_IN_FAILED; defeito interno segue adiante sem disfarce". O `signIn` segue essa regra e o `signUp` não.
   - Regras violadas: `architecture.md` §2.1, "Respostas e erros", porque o Service normaliza erros do servidor, não erros de programação. Cabe também em "tratamento de erro que engole a falha silenciosamente" e em "duplicação de regra que já existe".
   - Prejuízo concreto: um bug no cadastro aparece para a pessoa como "Verifique sua internet". Ninguém fica sabendo do defeito, porque o erro não chega ao `ErrorHandler` nem ao console. Além disso, entrar e cadastrar passam a tratar o mesmo tipo de erro de jeitos diferentes. A correção é reaproveitar `isServiceFailure`, só com a mensagem do cadastro.

## Sugestões (não bloqueiam)

- **Sessão gravada quando o perfil falha.** É o mesmo ponto que você recusou na Tarefa 2, agora no cadastro, e por isso não bloqueia. O `timeout(SIGN_UP_TIMEOUT_MS)` cobre o `supabase.auth.signUp` e o `loadProfile` juntos. Se o Supabase criar a conta e o perfil falhar ou demorar, a conta e a sessão do SDK ficam gravadas, mas o app mostra falha. O teste "leaving it for the next sign-in" já trata isso como comportamento esperado.
- **Código morto em `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.ts`.** `registerOrReconcileAccount` e `createUnknownOutcomeError` não têm mais nenhuma chamada em produção. Os códigos `UNKNOWN_OUTCOME` e `EMAIL_ALREADY_EXISTS_PENDING` provavelmente sobraram no `auth.model`. Vale remover ou marcar com `// TODO #22`, para ninguém achar que ainda estão em uso.
- **Nome do código de erro.** `createSignUpFailedError` devolve `code: 'NETWORK_ERROR'` também para um 500 do Supabase. O `signIn` usa um código neutro, `SIGN_IN_FAILED`. Um `SIGN_UP_FAILED` seria mais fiel, mas só se a spec permitir.
- **O erro de e-mail do servidor fica na tela enquanto a pessoa digita.** Em `/home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-up/sign-up.ts`, o `emailServerError` só é limpo no próximo envio. Até lá, ele esconde a validação do próprio campo, porque fica no `@if` antes do `@else if` em `sign-up.html`. Daria para limpá-lo quando o valor do e-mail mudar.
- **Mensagem do e-mail repetido aparece duas vezes.** No CA7, a tela mostra a faixa geral "Já existe uma conta… Acesse sua conta existente" e também o erro do campo. Quem confere isso contra a spec é o revisor de conformidade. Do lado do código, é só redundância.

## Observações fora do escopo deste diff

- `/home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-up/sign-up.ts` declara `styleUrl: './sign-up.css'`, e o arquivo `sign-up.css` existe. Isso viola a regra 2 de `01-angular-strict-rules.md`, que proíbe CSS por componente. A situação já existia antes deste diff e pode virar uma Issue de manutenção.
