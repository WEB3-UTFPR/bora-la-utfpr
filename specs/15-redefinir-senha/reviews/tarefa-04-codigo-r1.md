# Parecer de Código: Tarefa 4 (Tela "Criar nova senha")

**Veredito:** APROVADO

Revisei o diff inteiro (`git diff e7186f9a412bb18ce51d51ab56415429a8552cba`, 5 arquivos, +755) contra `docs/architecture.md` e `.agents/rules/01-angular-strict-rules.md`. Não alterei nenhum arquivo.

**Testes e lint:**
- `npx ng test --watch=false`: os 36 arquivos e os 545 testes passaram.
- `npx ng lint`: "All files pass linting."

**O que confere com a arquitetura:**
- **Acesso ao servidor:** a tela só usa o `AuthService` (§2.1, ID21). Não acessa `HttpClient` nem `mockAuthData` diretamente.
- **Padrões Angular (§2):** componente standalone sem `standalone: true`, `inject()`, `input()` para o `token` (via `withComponentInputBinding`, §4), estado em `signal`/`computed`, `@switch`/`@if`. Não há `*ngIf`, injeção por construtor nem `any`.
- **Formulário (§2.1, ID24):** Reactive Forms tipado (`nonNullable`), mensagens em português e envio desabilitado enquanto há erro. O formulário vira sinal por `toSignal(form.events)`, como já fazem `forgot-password`, `sign-in` e `vehicle-form` (modo zoneless).
- **`effect()` (§2):** usado só para o efeito colateral de conferir o link, com `onCleanup` cancelando as inscrições. É o mesmo padrão de `confirm-email.ts`.
- **Tratamento de erro (§2.1, "Respostas e erros"; §6, "Apoio da US05"):**
  - os erros esperados (`RESET_CHECK_FAILED`, `RESET_FAILED`, `RESET_UNKNOWN`) mostram o `message` vindo do Service;
  - um defeito interno vai ao `ErrorHandler` e a tela mostra uma mensagem genérica com nova tentativa;
  - nenhuma falha é engolida, e há teste provando que as falhas esperadas não chegam ao `ErrorHandler`.
- **Rota:** `/auth/reset-password` dentro de `AUTH_ROUTES`, conforme o mapa planejado no §4.
- **Dependências entre pastas (§3):** a tela importa só `core/` e `features/auth/`, sem importar outra feature.
- **Estilo:** fica só no `styles.css` global, com variáveis do design-tokens. Não criou `.css` por componente.
- **Segredos:** nenhum segredo nem URL de ambiente no código.
- **Testes:** verificam o que a pessoa vê (texto, `role`, `href`, `disabled`, ids dos campos) e o contrato do Service. Não dependem de detalhes internos do componente.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
1. **Mínimo de 8 caracteres repetido.** O `Validators.minLength(8)` e a mensagem "A senha deve ter no mínimo 8 caracteres." já existem em `features/auth/sign-up/sign-up.ts:84` e `sign-up.html:98`, e agora se repetem em `features/auth/reset-password/reset-password.ts:14` e `:59`. Se a regra mudar em só um dos lugares, a troca de senha passa a aceitar uma senha que o cadastro recusa. Sugestão: uma constante `PASSWORD_MIN_LENGTH` compartilhada.
2. **Validador importado de outra tela.** `reset-password.ts:11` importa `passwordMatchValidator` de `../sign-up/sign-up`, ou seja, uma tela depende do arquivo de outra tela. A dependência é permitida (mesma feature), e reaproveitar é melhor que copiar. Mesmo assim, um arquivo próprio de validadores em `features/auth/` evitaria que uma refatoração da tela de cadastro quebre a de troca de senha.
3. **Quinta versão da mesma checagem de `AuthError`.** `hasAuthErrorCode` (`reset-password.ts:33`) faz o mesmo que `isAuthError` (`core/auth/auth.ts:153`, privada), `isResetRequestFailedError` (`forgot-password.ts:24`) e `isExpectedSignInError` (`sign-in.ts:45`). Segue o costume já existente nas telas. Exportar uma única checagem `hasAuthErrorCode` de `core/auth/auth.model.ts` acabaria com as cópias.
4. **Troca do `token` durante o envio.** Se o `token` mudar com a tela aberta, o `onCleanup` do `effect` (`reset-password.ts:121-124`) cancela o `resetSubscription`, mas não volta `isSubmitting` para `false`. Quando o novo link for válido, o botão fica travado em carregamento. Só acontece se a query string mudar na mesma instância, então o risco é baixo.
5. **CSS repetido.** Os blocos `.reset-password-*` em `styles.css` repetem quase linha a linha os `.forgot-password-*` (linhas 653-710 do arquivo). Classes comuns às telas de autenticação, como `.auth-form` e `.auth-field`, reduziriam a manutenção.

## Observações fora do escopo deste diff
- Já existiam três checagens quase iguais de `AuthError` (`core/auth/auth.ts:153`, `forgot-password.ts:24`, `sign-in.ts:45`), além das duas `isTripServiceError` repetidas em `trips-page.ts:66` e `trip-form-page.ts:103`. Podem virar uma Issue de manutenção.
- `features/auth/sign-up/sign-up.css` existe, contrariando a regra de "PROIBIDO criar `.css` ou `.scss` por componente" (`01-angular-strict-rules.md`, §2). O problema já existia e o diff não mexe nesse arquivo. Também pode virar uma Issue de manutenção.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/reset-password/reset-password.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/reset-password/reset-password.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/reset-password/reset-password.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/auth.routes.ts
- /home/user/bora-la-utfpr/apps/web/src/styles.css
