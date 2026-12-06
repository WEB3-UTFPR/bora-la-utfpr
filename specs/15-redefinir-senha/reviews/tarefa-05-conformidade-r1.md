# Parecer de Conformidade — Tarefa 5

**Veredito:** APROVADO

A tarefa atende ao CA7 e ao CA3 por inteiro, e não encontrei apontamentos. Os testes passam: 36 arquivos e 549 testes (`npx ng test --watch=false`).

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA7: na tela de entrada, tocar em "Esqueci minha senha?" leva a `/auth/forgot-password`. Pelas decisões do entendimento, o link fica embaixo do campo de senha. | atendido | `apps/web/src/app/features/auth/sign-in/sign-in.html:46-48`; `apps/web/src/app/features/auth/sign-in/sign-in.spec.ts` (describe "US03 CA7": confere o href, a posição entre o campo de senha e "lembrar de mim", e a navegação ao tocar); `apps/web/src/app/app.spec.ts` (o roteador termina em `/auth/forgot-password`) |
| CA3: com a nova senha, a pessoa entra. | atendido | `apps/web/src/app/app.spec.ts`, no `it.each` "should go from 'Esqueci minha senha?'…": a pessoa entra com `novaSenha456`, chega a `/trips` e `isSignedIn()` vira true |
| CA3: a senha anterior é recusada com "E-mail ou senha incorretos." | atendido | `apps/web/src/app/app.spec.ts`: a senha antiga é testada contra a conta já alterada pelo PATCH real da troca, não contra um mock. Aparece `#sign-in-error` = "E-mail ou senha incorretos. Confira e tente de novo.", que é a mensagem da US02 (`specs/11-entrar-sair-conta/spec.md:64`, `core/auth/auth.ts:57`). Não há busca em `/users` e a rota continua em `/auth/sign-in` |
| CA3: o e-mail pendente ou o bloqueio da conta continuam como estavam | atendido | `apps/web/src/app/app.spec.ts`: os dois casos do `it.each` (pendente e bloqueada) comparam `emailConfirmedAt` e `blockedUntil` com os valores de antes e conferem o aviso correspondente na tela |
| O caminho inteiro do plano: link, pedido, caixa de demonstração, salvar a senha, sucesso sem entrar sozinho, entrar | atendido | `apps/web/src/app/app.spec.ts`: o teste confere a frase neutra do pedido, abre a caixa de demonstração em `/auth/reset-password?token=<token>`, confere "Senha alterada. Entre com a nova senha." e que `isSignedIn()` é false antes da nova entrada (reforça o CA2) |

Fora desta tarefa: CA1, CA2 (só no que vai além do que o teste de ponta a ponta toca), CA4, CA5, CA6, CA8 e CA9.

O diff toca apenas os três arquivos previstos no plano. Não há comportamento além do que a spec pede. A asserção antiga `not.toContain('Esqueci minha senha')`, que vinha da US02, foi removida, o que é coerente com o CA7.

## Apontamentos

