# Parecer de Código — Tarefa 2

**Veredito:** APONTAMENTOS

O que rodei: `auth.spec.ts` passou inteiro (84 de 84). Leitura do diff completo; consultei `mock-auth-data.ts`, `remember-me-storage.ts`, `supabase-client.ts`, `session-store.ts` e o `_signOut` do `@supabase/auth-js` 2.120.0 instalado.

## Apontamentos (bloqueiam)

1. **Quando a entrada falha depois que o Supabase já aceitou a senha, a sessão do Supabase fica gravada no navegador** — `apps/web/src/app/core/auth/auth.ts`, `signIn()` (o `switchMap(loadProfile)`, depois `timeout`, depois `catchError`).
   - **O que acontece:** o `signInWithPassword` resolve, e o cliente real já grava a sessão na gaveta escolhida pelo `RememberMeStorage`. Se em seguida a leitura ou criação do perfil falha (HTTP 0/500) ou estoura os 15 s, o `catchError` só converte o erro para `SIGN_IN_FAILED`. Ninguém chama `supabase.auth.signOut`. Os sinais ficam vazios, mas a sessão continua guardada.
   - **O teste confirma o furo:** "should turn a failure to read or create the profile into SIGN_IN_FAILED (CA3)" (`auth.spec.ts:1111`) só olha os sinais e não verifica que a sessão saiu do armazenamento.
   - **Regra violada:** architecture.md §2.1, "Autenticação e sessão": o `AuthService` concentra a sessão, e as telas e os sinais são a única verdade sobre quem está conectado. Também cai em "tratamento de erro que engole a falha": o erro é convertido, mas o efeito pela metade fica para trás.
   - **Prejuízo concreto:**
     - A pessoa vê "Não foi possível entrar agora…" e mesmo assim aparece conectada ao reabrir o app ou recarregar a página, porque o `restoreSession` lê a sessão guardada.
     - Com "Lembrar de mim" marcado, num computador compartilhado, isso deixa uma sessão persistente que a pessoa acredita não ter aberto (contradiz o CA3 e o espírito do CA5).
     - Enquanto isso, o `onAuthStateChange` ignora o `TOKEN_REFRESHED` (porque `isSignedIn()` está falso), mas o cliente segue renovando o token em segundo plano.

## Sugestões (não bloqueiam)

- **`signOut()` (`auth.ts`) não olha o erro devolvido.** O `supabase.auth.signOut` devolve `{ error }` em vez de rejeitar a promise, então o `.catch(...)` só pega exceções lançadas. Uma falha ao revogar no servidor passa sem registro. A saída local está garantida (no auth-js 2.120 o `scope: 'local'` apaga a sessão antes da requisição, e o comentário está correto). Mesmo assim, vale mandar o `error` resolvido para o `ErrorHandler`, para não perder o sinal.
- **`fromSupabaseSignInError` também compara `error.message === 'Invalid login credentials'`.** Depender do texto da mensagem é frágil. Se o `code` sozinho já basta na versão fixada, dá para remover o segundo critério.
- **Os testes de reset-password em `auth.spec.ts` (por volta das linhas 2013-2014) ainda conferem que `SESSION_KEY` (`bora-la.session`) está vazio.** Essa chave não é mais gravada por ninguém, então a asserção passa sempre e não prova nada. Trocar por `SUPABASE_STORAGE_KEY` ou remover.
- **Contorno do `blockedUntil` repetido em três specs.** `app.spec.ts`, `trips-page.spec.ts` e `trip-detail-page.spec.ts` repetem o mesmo trecho que injeta `blockedUntil` via `currentAccount.update` (TODO #14). Poderia virar um utilitário no `testing/supabase-client.stub.ts`. Também mexe direto num sinal público do serviço, o que acopla esses testes ao detalhe de implementação; aceitável enquanto o TODO #14 estiver aberto.
- **`invalidCredentialsError()` é exportado pelo stub, mas `auth.spec.ts` recria o `AuthApiError` na mão três vezes.** Usar o utilitário.

## Observações fora do escopo deste diff

- **`SessionStore`, `findAccountById` e `bora-la.session` ficaram sem uso.** `SessionStore` (`core/auth/session-store.ts`) não tem mais nenhum consumidor em produção: `remember-me-storage.ts` só usa os tokens `PERSISTENT_SESSION_STORAGE` e `TAB_SESSION_STORAGE` desse arquivo. O mesmo vale para `MockAuthData.findAccountById`. Além disso, o §6 do architecture.md ainda descreve `bora-la.session` e o `SessionStore`. Candidatos a limpeza e atualização de doc no fim da #22, ou numa Issue de manutenção.
- **A prova da US03 CA3 ficou desativada.** Em `app.spec.ts`, o teste que provava que a senha nova entra e a antiga é recusada foi trocado por um TODO #22, porque a redefinição de senha segue simulada no json-server, fora do Supabase. Está declarado como fora de escopo na spec; vale registrar como débito explícito.
