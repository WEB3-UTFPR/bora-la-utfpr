# Parecer de Código — Tarefa 3 (rodada 2)

**Veredito:** APROVADO

Escopo: `git diff 01b8c9a -- apps`, 8 arquivos. Arquivos novos: `core/auth/link-token.ts` e `.spec.ts`, além de `forgot-password.ts`, `.html` e `.spec.ts`. Arquivos alterados: `auth.routes.ts`, `demo-mailbox.ts` e `styles.css`.

Verificações:
- `npx ng test --watch=false`: 35 arquivos e 525 testes passaram. Na rodada 1 eram 34 e 521. A diferença são os 4 testes novos de `extractLinkToken`.
- `npx ng lint`: "All files pass linting."

## Apontamento aceito na rodada 1 (A, `extractToken` duplicada)

Está resolvido.
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/link-token.ts` tem uma única função, `extractLinkToken(link: string): string`. Ela carrega o `// TODO #22` que liga o formato do link à migração para o Supabase Auth. Tem teste próprio em `link-token.spec.ts`, que cobre o link de recuperação, o de confirmação, o link sem query e a query sem `token`.
- Procurei `get('token')`, `indexOf('?')` e `extractToken` em `apps/web/src`. A leitura do token só existe agora em `link-token.ts`. As duas telas a usam:
  - `forgot-password.ts:59`, dentro do `computed` `resetToken`;
  - `demo-mailbox.ts:61`, em `readonly extractToken = extractLinkToken`, que mantém o nome usado em `demo-mailbox.html:22`.
- Está de acordo com a arquitetura:
  - §3: features importam `core/`, e `core/` não importa features.
  - §2.1: o formato do link pertence ao contrato da camada de autenticação, por isso a função fica em `core/auth/`, junto do `AuthService` e do modelo.
  - Não é abstração para um caso só: a função tem dois usos reais.

O resto do diff é igual ao que foi aprovado na rodada 1:
- componente standalone, `inject()`, signals e `computed`, `@if`;
- Reactive Forms tipado, com envio desabilitado quando há erro ou durante o envio;
- acesso aos dados só pelo `AuthService`;
- falha prevista vira mensagem, e defeito interno vai ao `ErrorHandler`;
- rota de acordo com o §4;
- CSS global com tokens.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

- `demo-mailbox.ts:61` (`readonly extractToken = extractLinkToken;`) é só um alias para o template. Funciona e manteve o diff pequeno. Uma alternativa seria um `computed` com o token, como a tela nova faz em `resetToken`, mas isso é questão de estilo e não causa prejuízo.
- As sugestões da rodada 1 que Gabriel não promoveu não estão repetidas aqui: helper de validação, arquivo de validações do auth, checkbox nativo, `aria-describedby` e marcação repetida da caixa.

## Observações fora do escopo deste diff

As mesmas da rodada 1, candidatas a Issue de manutenção:
- Há CSS por componente em `features/auth/sign-up/sign-up.css` e em `components/*/*.css`, o que contraria a regra 2 de `01-angular-strict-rules.md`.
- Falta a linha da US03 no §6 do `docs/architecture.md`. Se nenhuma tarefa posterior do plano cobrir isso, conferir no fechamento da Issue.

Revisei somente o diff e não alterei nenhum arquivo.
