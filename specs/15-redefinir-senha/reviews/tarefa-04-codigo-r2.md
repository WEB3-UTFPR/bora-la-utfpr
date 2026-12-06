# Parecer de Código: Tarefa 4 (Tela "Criar nova senha"), rodada 2

**Veredito:** APROVADO

Revisei o diff inteiro de `git diff e7186f9a412bb18ce51d51ab56415429a8552cba -- apps` contra `docs/architecture.md` e `.agents/rules/01-angular-strict-rules.md`. Não alterei nenhum arquivo.

O diff é o mesmo da rodada 1: os mesmos 5 arquivos, com 755 linhas acrescentadas. Isso confirma que o código não mudou. A única correção aceita na rodada 1 foi feita na spec, então nada do que julguei naquela rodada mudou.

**Testes e lint, rodados agora:**
- `npx ng test --watch=false`: os 36 arquivos e os 545 testes passaram.
- `npx ng lint`: "All files pass linting."

**O que segue de acordo com a arquitetura:**
- **Acesso ao servidor (§2.1):** a tela só fala com o servidor pelo `AuthService`, obtido com `inject()`. Ela não usa o `HttpClient` diretamente.
- **Padrões do Angular (§2):**
  - o componente é standalone e não declara `standalone: true`;
  - o `token` chega como `input()`, pelo `withComponentInputBinding` (§4);
  - o estado fica em `signal` e `computed`, e o template usa `@switch` e `@if`;
  - não há `any`, injeção pelo construtor nem `*ngIf`.
- **Formulário (§2.1, ID24):** é um Reactive Form tipado e `nonNullable`, com mensagens em português. O envio fica desabilitado enquanto houver erro ou enquanto o envio estiver em andamento. Os eventos do formulário viram sinal com `toSignal(form.events)`, como já fazem as outras telas de autenticação.
- **`effect()`:** só confere o link. O `onCleanup` cancela as inscrições.
- **Erros (§2.1 "Respostas e erros"; §6 "Apoio da US05"):**
  - os códigos esperados mostram a mensagem que vem do Service;
  - um defeito interno vai para o `ErrorHandler`, e a tela mostra uma mensagem genérica com nova tentativa;
  - nenhuma falha é ignorada sem aviso, e um teste prova que as falhas esperadas não chegam ao `ErrorHandler`.
- **Rota:** `/auth/reset-password` fica dentro de `AUTH_ROUTES`, como planejado no §4.
- **Dependências entre pastas (§3):** a tela importa só de `core/` e da própria feature `auth`.
- **Estilo:** fica só no `styles.css` global e usa as variáveis do design-tokens. Não há CSS por componente.
- **Segredos:** não há segredo nem URL de ambiente no código.
- **Testes:** verificam o que a pessoa vê (texto, `role`, `href`, `disabled`) e o que a tela pede ao Service. Não dependem de detalhes internos do componente.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
As cinco sugestões da rodada 1 continuam válidas, mas o usuário decidiu não promovê-las (`tarefa-04-decisoes-r1.md`). Ficam registradas só para constar, sem reabrir a decisão:
- o mínimo de 8 caracteres e a sua mensagem estão repetidos no cadastro e nesta tela;
- `passwordMatchValidator` vem do arquivo da tela de cadastro (`../sign-up/sign-up`);
- `hasAuthErrorCode` é a quinta versão da mesma checagem de `AuthError`;
- se o `token` mudar durante o envio, `isSubmitting` não volta para `false`;
- os blocos `.reset-password-*` repetem quase linha a linha os `.forgot-password-*`.

Achado novo, sem impacto: `reset-password.html` usa a classe `reset-password-alert` (nas linhas `id="reset-password-error"` e `id="reset-password-unknown"`), mas ela não existe em `styles.css`. Isso não quebra nada. Basta remover a classe do template ou criar a regra no CSS.

## Observações fora do escopo deste diff
Repito as observações da rodada 1. Ambas podem virar Issue de manutenção:
- Já existiam checagens de `AuthError` repetidas (`core/auth/auth.ts:153`, `forgot-password.ts:24`, `sign-in.ts:45`) e duas cópias de `isTripServiceError` (`trips-page.ts`, `trip-form-page.ts`).
- O arquivo `features/auth/sign-up/sign-up.css` contraria a regra 2 de `01-angular-strict-rules.md`, que proíbe CSS por componente. Esse arquivo já existia antes deste diff.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/reset-password/reset-password.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/reset-password/reset-password.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/reset-password/reset-password.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/auth.routes.ts
- /home/user/bora-la-utfpr/apps/web/src/styles.css
