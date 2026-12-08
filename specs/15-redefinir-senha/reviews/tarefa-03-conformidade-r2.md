# Parecer de Conformidade — Tarefa 3 (rodada 2)

**Veredito:** APROVADO

Diff conferido: `git diff 01b8c9a -- apps`, com 8 arquivos e 645 linhas a mais e 8 a menos.
Testes: `npx ng test --watch=false` passou inteiro, com 35 arquivos e 525 testes. Na rodada 1 eram 34 arquivos e 521 testes. A diferença é o novo `link-token.spec.ts`, que tem 4 testes.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| A rota `/auth/forgot-password` existe | atendido | `apps/web/src/app/features/auth/auth.routes.ts:11`. O teste "serves the screen at /auth/forgot-password" confirma. |
| Tela de pedido: título, campo "E-mail", botão "Enviar link", link "Entrar"; a caixa de demonstração fica abaixo no celular e ao lado a partir de md | atendido | `forgot-password.html:3,20,41-53`. Em `styles.css`, `.forgot-password-layout` fica em coluna e passa para linha em `@media (min-width: 768px)`. |
| CA1 (tela): o link `/auth/reset-password?token=<token>` aparece na caixa de demonstração, com o aviso "nenhum e-mail real foi enviado" e "Simular falha no envio" | atendido | `forgot-password.html:55-79`. O teste confere o href `/auth/reset-password?token=tok-reset-1`, o aviso e o checkbox. |
| CA1: um novo pedido invalida o link anterior | fora desta tarefa | É regra do serviço (Tarefa 1). A tela só troca `demoMessage` a cada resposta. |
| CA5 (tela): a mesma frase com e sem conta, e nenhuma mensagem na caixa sem conta | atendido | `forgot-password.ts` (`next:` de `onSubmit`). Há teste para conta existente e teste para e-mail sem conta. |
| CA6 (pedido): mostra a falha com a frase da spec, mantém o e-mail e permite nova tentativa | atendido | `forgot-password.ts` (`error:` e `toMessage`). O teste "shows the failure, keeps the e-mail and allows a new attempt" faz duas chamadas e verifica as duas. |
| CA6: botão desabilitado durante o envio | atendido | `isSubmitDisabled`. O teste usa um Subject pendente, e o segundo clique não gera nova chamada. |
| CA8 (e-mail): "Informe seu e-mail." e "Informe um e-mail válido.", com o botão desabilitado | atendido | `emailError` e `isSubmitDisabled`, cobertos pelos 4 testes do bloco CA8. |
| Abandono: com falha simulada ou conexão caída, a tela informa, mantém o e-mail e permite tentar de novo | atendido | Mesma evidência do CA6. |
| Ajuste aceito na triagem r1 (apontamento A): leitura do token em uma função única em `core/auth/`, com teste próprio, usada pela tela de pedido e pela caixa da US01 | atendido | Ver o detalhe abaixo. |

Detalhe do ajuste da triagem:
- A função está em `apps/web/src/app/core/auth/link-token.ts`, com o `// TODO #22`.
- O teste dela, `link-token.spec.ts`, cobre o link de recuperação, o de confirmação, o link sem query string e a query string sem token.
- A tela de pedido usa a função em `forgot-password.ts:59`.
- A caixa da US01 também usa: `demo-mailbox.ts:61` traz `readonly extractToken = extractLinkToken`, e `demo-mailbox.html:22` continua chamando `extractToken(...)`.
- Não sobrou nenhuma cópia da lógica no repositório. Conferi com grep por `extractToken` e `extractLinkToken`.

## Apontamentos

Nenhum.

As observações da rodada 1 continuam valendo e não reprovam a tarefa:
- A mensagem genérica de defeito interno vem do `plan.md`.
- O aviso aparece com o "N" maiúsculo ("Nenhum e-mail real foi enviado").

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/link-token.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/link-token.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/components/demo-mailbox/demo-mailbox.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/forgot-password/forgot-password.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/forgot-password/forgot-password.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/forgot-password/forgot-password.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/auth.routes.ts
- /home/user/bora-la-utfpr/apps/web/src/styles.css

Não alterei nenhum arquivo. Só rodei `git diff`, `grep` e a suíte de testes.
