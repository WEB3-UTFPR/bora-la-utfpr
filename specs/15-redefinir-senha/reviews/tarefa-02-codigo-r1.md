# Parecer de Código: Tarefa 2 (Conferir o link e trocar a senha no serviço)

**Veredito:** COM APONTAMENTOS

O diff olhado é `git diff adead6448f28e7d7ce48eb18e2ca1d2999dfb88c`, com 5 arquivos em `apps/web/src/app/core/auth/` (`auth.model.ts`, `auth.ts`, `auth.spec.ts`, `mock-auth-data.ts`, `mock-auth-data.spec.ts`). Rodei `npx ng test --watch=false`: 33 arquivos e 502 testes, todos passaram. `npx ng lint` não acusou nada.

## Apontamentos (bloqueiam)

1. **`checkPasswordResetToken` não converte o erro e não tem tempo limite.** Arquivo: `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts:446`
   ```ts
   checkPasswordResetToken(token: string): Observable<PasswordResetTokenStatus> {
     return this.mockAuthData
       .findUsablePasswordResetLink(token)
       .pipe(map((account) => (account ? 'valid' : 'invalid')));
   }
   ```
   - **Regra violada:** `docs/architecture.md` §2.1, "Respostas e erros". Os Services "normalizam erros com `code`, `message` em português [...] A interface não interpreta formatos específicos do json-server ou do Supabase [...] O formato externo é convertido na camada de dados".
   - **Prejuízo concreto:**
     - Se o `GET /mockAuthAccounts` falhar (erro 500 ou conexão caída), chega à tela um `HttpErrorResponse` cru. A tela da Tarefa 3, que chama este método ao abrir `/auth/reset-password`, vai ter que entender o formato HTTP (a camada que a regra proíbe) ou tratar o erro como genérico sem mensagem do contrato.
     - Sem `timeout`, um servidor que não responde deixa a tela carregando para sempre. Todas as outras operações do `AuthService` têm tempo limite, inclusive o caso parecido, `confirmEmail` (`timeout(CONFIRMATION_TIMEOUT_MS)` mais `normalizeConfirmationError`). `resetPassword`, logo abaixo, também tem.
   - **Observação:** o `spec.md` e o `plan.md` não dizem o que a tela mostra quando a conferência falha. O código e a mensagem dessa falha são decisão do usuário: pode ser um ajuste na spec ou um item para o revisor de conformidade. Isso não muda que o serviço, do jeito que está, entrega à tela um formato que o §2.1 proíbe.

## Sugestões (não bloqueiam)

- **O comentário de `resetPassword` (`auth.ts:456`) não bate com o código.** Ele diz "qualquer falha antes do PATCH: RESET_FAILED". Só que o `timeout(RESET_PASSWORD_TIMEOUT_MS)` (`auth.ts:478`) vale para a operação inteira, então se o `GET` de conferência estourar o tempo, sai `RESET_UNKNOWN`, embora nada tenha sido gravado. O comportamento segue o plano ("tempo esgotado vira `RESET_UNKNOWN`") e é a escolha segura. Basta deixar o comentário dizendo "erro HTTP antes do PATCH" para não confundir quem mexer depois.
- **`savePasswordReset` (`mock-auth-data.ts:343`) pode apagar um link emitido no meio.** Ele monta `passwordResetLinks` a partir da cópia da conta lida no `GET`. Se um novo pedido de recuperação acontecer entre a conferência e o `PATCH`, esse link novo some da lista. É o mesmo padrão do `confirmEmail`, aceitável no simulado e já coberto pelo `// TODO #22`. Pode valer uma linha no comentário registrando esse limite.
- **A regra de validade do link se repete.** A condição "`active` e `now < expiresAt`" de `findUsablePasswordResetLink` (`mock-auth-data.ts:313`) é a mesma do `confirmEmail` (`now >= expiresAt` dá inválido), com nomes de campos diferentes. São só duas ocorrências e os tipos de link são diferentes, então não justifica criar uma abstração agora. Se aparecer uma terceira, aí vale juntar num helper.

## Pontos conferidos sem problema

- A camada está respeitada. `AuthService` usa `MockAuthData` e o `HttpClient` fica só na camada de dados; os Services usam `inject()`; não há URL nem segredo novo no código, porque a base vem de `AUTH_API_URL`.
- Os `// TODO #22` estão no código simulado, como a spec exige.
- Erros não ficam escondidos:
  - um defeito interno (por exemplo, falha do Web Crypto) passa adiante sem disfarce;
  - status 0 no `PATCH` vira `RESET_UNKNOWN`;
  - os outros erros HTTP viram `RESET_FAILED`;
  - o `catchError` de fora deixa passar o `AuthError` já convertido.
- Os testes verificam o comportamento que se vê de fora: o corpo do `PATCH` com só três chaves, o resumo recalculado, a senha que nunca aparece no corpo, o `signIn` depois da troca, o `expectNone` de gravações e o tempo limite com relógio simulado. Nenhum depende de detalhe interno que quebraria numa refatoração.

## Observações fora do escopo deste diff

- **`AuthError.code` é um `string` livre** (`auth.model.ts:81`, já existia antes). Com uma união literal dos códigos (`RESET_FAILED`, `RESET_UNKNOWN`, `INVALID_CREDENTIALS`...), as telas teriam conferência de tipos ao tratar cada caso. Fica como candidata a Issue de manutenção.
