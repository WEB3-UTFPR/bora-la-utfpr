# Parecer de Conformidade — Tarefa 4 (rodada 2)

**Veredito:** APROVADO

O único apontamento da rodada 1 foi resolvido. A tabela "Mensagens exibidas" da spec agora tem a linha "Confirmação vazia | `"Confirme a nova senha."`" (`specs/15-redefinir-senha/spec.md:59`), e essa é exatamente a frase do código (`reset-password.ts:15`) e do teste. O código não mudou desde a rodada 1.

Fora a linha nova, a spec mudou em um só ponto: o preenchimento com espaços da linha "Se o servidor der erro ou cair" foi ajustado, e o texto da linha continua o mesmo. O `status: aprovada` do frontmatter não foi alterado.

Rodei `npx ng test --watch=false`: os 36 arquivos e os 545 testes passaram, entre eles `reset-password.spec.ts`. Não alterei nenhum arquivo.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Tela `/auth/reset-password`: título "Criar nova senha", campos "Nova senha" e "Confirmar nova senha", botão "Salvar nova senha" | atendido | `auth.routes.ts:13`; `reset-password.html:2,55,76,98`; teste "shows the title, both fields..." |
| CA2: troca a senha e mostra "Senha alterada. Entre com a nova senha." com link para `/auth/sign-in`, sem conectar a pessoa | atendido | `reset-password.ts:150-154`; `reset-password.html:31-38`; teste "CA2 — senha alterada" (confere que `signIn` não foi chamado e que o link tem `href="/auth/sign-in"`) |
| CA4: com link inválido, expirado ou usado, o formulário some, aparece a orientação e o link para `/auth/forgot-password`; inclui o link que vence com a tela aberta | atendido | `reset-password.html:23-30`; `reset-password.ts:153`; testes "hides the form..." e "switches to the guidance..." |
| CA6 (tela de troca): a falha ao salvar mostra a mensagem da spec, mantém os campos e permite tentar de novo; o botão fica desabilitado durante o envio | atendido | `reset-password.ts:139-167`; testes "disables ... while saving" e "keeps the fields and allows a new attempt" |
| CA8 (campos de senha): mensagens para nova senha vazia, senha curta, confirmação vazia e confirmação diferente, com o botão desabilitado | atendido. Todas as mensagens agora estão na tabela da spec | `reset-password.ts:13-16,87-116`; bloco de testes "CA8" |
| CA9 (tela): com a resposta perdida, a tela sai do carregamento e mostra a mensagem, sem afirmar sucesso nem falha | atendido | `reset-password.ts:157-160`; `reset-password.html:46-50`; teste "CA9 — resposta perdida" |
| Mensagem "Se o servidor der erro ou cair" ao conferir o link: sem formulário e com nova tentativa | atendido | `reset-password.html:9-22`; `reset-password.ts:170-185` |
| Abandono: sair sem salvar não muda nada | atendido | a tela só grava ao enviar, e o `onCleanup` cancela as inscrições (`reset-password.ts:122-127`) |
| CA7 e o CA3 completo | fora desta tarefa | Tarefa 5 |

## Apontamentos

Nenhum.

Arquivos revisados:
- /home/user/bora-la-utfpr/specs/15-redefinir-senha/spec.md
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/reset-password/reset-password.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/reset-password/reset-password.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/reset-password/reset-password.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/auth.routes.ts
- /home/user/bora-la-utfpr/apps/web/src/styles.css
