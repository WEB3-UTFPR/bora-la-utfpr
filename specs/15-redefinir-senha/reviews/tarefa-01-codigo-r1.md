# Parecer de Código: Tarefa 1 (Pedir o link de recuperação no serviço)

**Veredito:** APROVADO

O diff fica na camada de dados, como pede o §2.1. As telas não são tocadas. `requestPasswordReset` está no `AuthService`, o único ponto de autenticação. A gravação no json-server está em `MockAuthData`, que lê a URL do token `AUTH_API_URL` e as dependências por `inject()`, sem nenhum endereço escrito no código. As falhas viram o `AuthError` normalizado, com `code` e `message` em português. Só erro HTTP e tempo esgotado viram `RESET_REQUEST_FAILED`; um defeito interno é repassado sem disfarce, então nenhum erro some em silêncio. Os trechos simulados levam o `// TODO #22`, como nas outras histórias. A senha e os links não entram no perfil `users`.

Rodei os dois comandos de verificação em `apps/web`:
- `npx ng test --watch=false`: 33 arquivos e 478 testes, todos passando.
- `npx ng lint`: todos os arquivos passam.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- **Tipo e regra copiados da confirmação de e-mail.**
  - O tipo novo `PasswordResetLink` (`/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.model.ts`) e o seu tipo de status têm os mesmos campos e os mesmos valores de `ConfirmationLink` e `ConfirmationLinkStatus`, no mesmo arquivo.
  - A regra "o link novo invalida o ativo" (`map` com `status === 'active'` virando `'superseded'`) aparece pela terceira vez em `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.ts`, perto das linhas 260, 293 e na nova `issuePasswordResetLink`.
  - Um tipo comum (por exemplo `SingleUseLink`) e uma pequena função de substituição evitariam que os três pontos se separem. Mudar o ciclo de vida do link hoje exigiria mexer em três lugares.
  - Não bloqueia porque é tudo código simulado que a #22 vai trocar inteiro. Os dois conceitos também são diferentes no domínio, então o prejuízo concreto até lá é pequeno.
- **Conversão do erro sem função nomeada** (`/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts`, em `requestPasswordReset`). O `catchError` monta a conversão dentro do próprio método. Os fluxos vizinhos usam uma função nomeada (`normalizeSignInError`). Uma `normalizeResetRequestError` deixaria o mesmo padrão em todo o arquivo.
- **E-mail normalizado duas vezes.** `requestPasswordReset` chama `normalizeEmail(email)` antes de `findAccountByEmail`, que já normaliza por dentro. O resultado não muda, mas a segunda chamada pode ser retirada.
- **Teste do `AuthService` confere o corpo do `PATCH`.** O teste de CA1 em `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.spec.ts` verifica o corpo inteiro do `PATCH`, campo a campo. Isso é detalhe do `MockAuthData` e já está provado em `mock-auth-data.spec.ts`. Basta conferir que houve um `PATCH` e qual mensagem voltou, assim uma mudança no formato gravado não quebra os dois arquivos de teste. O padrão já existe no arquivo, por isso fica como sugestão.

## Observações fora do escopo deste diff
- Entre `publishConfirmationMessage` e `resendConfirmationMessage` (perto das linhas 250 e 283 de `mock-auth-data.ts`), a regra de substituir o link já se repetia antes desta tarefa. Pode virar uma Issue de manutenção junto com a primeira sugestão.
