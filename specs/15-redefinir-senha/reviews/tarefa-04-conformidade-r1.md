# Parecer de Conformidade — Tarefa 4

**Veredito:** COM APONTAMENTOS

O diff atende a todos os critérios da Tarefa 4. Há um apontamento: a tela mostra uma frase para a confirmação vazia que não está na spec. Rodei a suíte inteira (`npx ng test --watch=false`) e tudo passou: 36 arquivos e 545 testes, entre eles `reset-password.spec.ts`. O link "Esqueci minha senha?" na tela de entrada (CA7) e o caminho inteiro pelo roteador (CA3) ficam para a Tarefa 5 e não foram avaliados.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Tela em `/auth/reset-password`: título "Criar nova senha", campos "Nova senha" e "Confirmar nova senha", botão "Salvar nova senha" | atendido | `features/auth/auth.routes.ts:13`, `reset-password.html:2,55,76,98`; teste "shows the title, both fields..." |
| O token chega pela URL (`input()` + `withComponentInputBinding`) | atendido | `reset-password.ts:53`, `app.config.ts:20` (já existia). O teste passa o token com `setInput`; a ligação pela query string fica para o `app.spec.ts` da Tarefa 5 |
| CA2: a tela envia o token e a nova senha e mostra "Senha alterada. Entre com a nova senha." com link para `/auth/sign-in`, sem conectar a pessoa | atendido | `reset-password.ts:150-154`, `reset-password.html:31-38`; teste "CA2 — senha alterada" (confere `signIn` não chamado e link `href="/auth/sign-in"`) |
| CA4: link inválido, expirado ou usado esconde o formulário, mostra a mensagem da spec e o link para `/auth/forgot-password`; o caso do link que vence com a tela aberta também | atendido | `reset-password.html:23-30`, `reset-password.ts:153`; testes "hides the form..." e "switches to the guidance..." |
| Ajuste da Tarefa 2 (`RESET_CHECK_FAILED`): mostra a mensagem do serviço sem formulário e sem a orientação de link inválido, e permite conferir de novo | atendido | `reset-password.html:9-22`, `reset-password.ts:170-185`; teste "shows the failure, neither the form nor the invalid guidance..." |
| CA6: falha ao salvar mostra a mensagem da spec, mantém os campos e permite tentar de novo; botão desabilitado durante o envio | atendido | `reset-password.ts:139-167`, `reset-password.html:95-101`; testes "disables ... while saving" (inclui o segundo clique ignorado) e "keeps the fields and allows a new attempt" |
| CA8: mensagens para nova senha vazia, senha curta e confirmação diferente, e botão desabilitado | atendido, mas com texto fora da spec para a confirmação vazia (apontamento 1) | `reset-password.ts:13-16,87-116`; bloco de testes "CA8" |
| CA9: com a resposta perdida, a tela sai do carregamento e mostra a mensagem, sem dizer que deu certo nem que falhou | atendido | `reset-password.ts:157-160`, `reset-password.html:46-50`; teste "CA9 — resposta perdida" (sem `#reset-password-done` e sem `#reset-password-error`) |
| Defeito interno vai ao `ErrorHandler` e a tela mostra uma mensagem genérica com uma ação (padrão do plano/US02) | atendido | `reset-password.ts:187-190`; testes "defeito interno" |
| Abandono: sair da tela sem salvar não muda nada | atendido | a tela só grava ao enviar; ao destruir, `onCleanup` cancela as inscrições (`reset-password.ts:122-127`) |
| CA7 e o CA3 completo | fora desta tarefa | Tarefa 5 |

## Apontamentos
1. **Mensagem de confirmação vazia fora da spec** — `apps/web/src/app/features/auth/reset-password/reset-password.ts:15` (`CONFIRM_NEW_PASSWORD_REQUIRED_MESSAGE = 'Confirme a nova senha.'`), testada em `reset-password.spec.ts` no caso "asks to confirm the new password when the confirmation is left empty".
   Critério violado: o plano diz "Textos: todos vêm da tabela 'Mensagens exibidas' da spec". O CA8 diz "Dado que faltam dados [...] então cada campo mostra sua mensagem". A tabela da spec tem "Nova senha vazia", "Nova senha curta" e "Confirmação diferente", mas nenhuma linha para "Confirmação vazia".
   Evidência: a frase "Confirme a nova senha." não aparece na spec nem no PRD. O implementador a escreveu por conta própria. A spec tem uma lacuna real, porque o CA8 exige uma mensagem para cada campo vazio. Por isso cabe a você decidir: aceitar o texto e incluir a linha na tabela de mensagens da spec, ou pedir outra frase.

Observação, sem apontamento: o texto "Conferindo o link..." do estado de carregamento e a ação "Pedir um novo link" também não estão na tabela. Não são mensagens de resultado, e a spec pede um link para `/auth/forgot-password` sem fixar o texto dele. Por isso não os considerei divergência.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/reset-password/reset-password.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/reset-password/reset-password.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/reset-password/reset-password.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/auth.routes.ts
- /home/user/bora-la-utfpr/apps/web/src/styles.css
