# Parecer de Código: Tarefa 4 (Issue #11, US02), rodada 1

**Veredito:** APROVADO

Não há apontamentos bloqueantes. Revisei o diff de `git diff --cached`: 5 arquivos, 600 linhas adicionadas. Comparei com `/home/user/bora-la-utfpr/docs/architecture.md` e com o texto da Tarefa 4 em `specs/11-entrar-sair-conta/plan.md`.

**Verificações executadas** (em `apps/web`)
- `npx ng test --watch=false`: os 32 arquivos de teste e os 436 testes passaram.
- `npx ng lint`: nenhum problema ("All files pass linting").
- `npx prettier --check` nos arquivos do diff: não acusou nenhum.

**Conformidade com a arquitetura, ponto a ponto**
- O componente é standalone e não declara `standalone: true`. Usa `inject()` para AuthService, Router e ErrorHandler, e `input()` para `returnUrl`. Isso funciona porque `withComponentInputBinding()` está ligado em `app.config.ts:20`.
- O estado da tela fica em signals e `computed()`. O template usa `@if`. Como o app é zoneless, os eventos do Reactive Form chegam à tela por `toSignal(form.events)`, como pede a §2 da arquitetura.
- O acesso aos dados passa só pelo `AuthService`, sem `HttpClient` no componente (§2.1).
- O formulário é Reactive Forms tipado (`nonNullable`), com mensagens em português e envio desabilitado enquanto houver erro ou envio em andamento (§2.1, ID24).
- Erros: a mensagem normalizada do Service vai para a tela. Qualquer outro erro é tratado como defeito interno, vai para o `ErrorHandler` e a tela mostra uma mensagem genérica. Nada é engolido em silêncio, e o padrão é o mesmo de `trip-form-page.ts` (`toPublishMessage`, `toRouteMessage`).
- A rota `/auth/sign-in` bate com a §4 e fica dentro do `AUTH_ROUTES`, que já é carregado sob demanda (lazy).
- Imports: só de `core/` e da própria feature `auth`. Nenhuma outra feature é importada.
- O validador de e-mail não foi duplicado: o código reaproveita o `trimmedEmailValidator` do cadastro.
- Não há segredo nem URL de ambiente no código.
- Os tokens de CSS usados existem em `styles.css`.
- Os testes atuam pelo DOM (ids, rótulos, botão) e pelo contrato do `AuthService`, sem espiar estado interno. Resistem a refatoração.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- **Validador importado de um arquivo de componente:** `features/auth/sign-in/sign-in.ts:12` importa `trimmedEmailValidator` de `../sign-up/sign-up`. Está na mesma feature, então não viola a §3. Mas a tela de entrada passa a depender do arquivo do componente de cadastro. Um arquivo próprio de validadores em `features/auth/` (ou em `shared/`) evitaria esse acoplamento.
- **`isInternalPath` mora no componente** (`sign-in.ts:33`). A Tarefa 6 vai criar `returnUrl` nos guards de `core/auth/`. Se o guard ou outra tela precisar dessa checagem, `core/` não pode importar de `features/`. Mover a função para `core/auth/` quando houver o segundo uso evita duplicar a proteção contra redirecionamento aberto.
- **O componente repete os códigos de erro do Service** (`sign-in.ts:21`, `EXPECTED_SIGN_IN_ERROR_CODES`). O componente repete os códigos que o `AuthService` produz (`auth.ts:49`, `auth.ts:56`). Se o Service passar a emitir um código previsto novo, a tela vai tratá-lo como defeito: mensagem genérica e registro no `ErrorHandler`. Isso segue o padrão já aceito em `trip-form-page`, por isso fica como sugestão.
- **Inscrição sem `takeUntilDestroyed`** (`sign-in.ts:121`). Se a pessoa sair da tela durante o envio (o timeout é de 15 s), por exemplo clicando em "Criar conta", o `next` ainda chama `navigateByUrl` e a leva para `/trips` ou para o `returnUrl`. `demo-mailbox.ts` e `trip-form-page.ts` já usam `takeUntilDestroyed`.
- **`aria-describedby` sempre presente** (`sign-in.html:20` e `:39`). O atributo aponta para `sign-in-email-error` e `sign-in-password-error` mesmo quando esses elementos não existem. Ligá-lo só quando houver erro (`[attr.aria-describedby]="emailError() ? '...' : null"`) é mais limpo para leitores de tela. O teste atual exige o atributo apenas no cenário com erro.
- **Estilos da feature divididos em dois lugares.** O cadastro usa `sign-up.css` (`styleUrl`), e a entrada usa o `styles.css` global (`styles.css:588-649`). Era o arquivo previsto no plano, mas `max-width: 480px` agora aparece nos dois. Um token (por exemplo `--auth-form-max-width`) ou o mesmo padrão nas duas telas evitaria que as larguras se desalinhem.

## Observações fora do escopo deste diff
- `apps/web/src/app/features/auth/sign-up/sign-up.css` não passa no `npx prettier --check`. O problema é anterior: o arquivo não está no diff. Candidato a Issue de manutenção, ou a um `prettier --write` numa `chore/`.
- Para o revisor de conformidade: quando `canDrive()` é falso (conta pendente ou bloqueada), o `returnUrl` é sempre ignorado e a pessoa vai para `/trips`, mesmo que o destino só exija login. O código faz isso de propósito (`sign-in.ts:133-138`). Vale conferir se é o que a spec pede no CA1. Não achei "returnUrl" no `spec.md`.
- O despacho não trouxe o caminho do `spec.md` nem o texto da tarefa. Usei `/home/user/bora-la-utfpr/specs/11-entrar-sair-conta/plan.md`, linhas 51-54.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-in/sign-in.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-in/sign-in.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-in/sign-in.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/auth.routes.ts
- /home/user/bora-la-utfpr/apps/web/src/styles.css

Lembrete do fluxo: este parecer deve ser gravado sem edição em `specs/11-entrar-sair-conta/reviews/tarefa-04-codigo-r1.md`. Não gravei nada, porque o revisor é somente leitura.
