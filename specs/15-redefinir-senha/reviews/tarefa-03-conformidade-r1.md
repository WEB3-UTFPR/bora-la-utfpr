# Parecer de Conformidade — Tarefa 3

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Rota `/auth/forgot-password` pública | atendido | `apps/web/src/app/features/auth/auth.routes.ts:11` |
| Tela de pedido: título "Esqueci minha senha", campo "E-mail", botão "Enviar link", link de volta para "Entrar"; caixa de demonstração abaixo no celular e ao lado a partir de md | atendido | `apps/web/src/app/features/auth/forgot-password/forgot-password.html:3,20,41-47,50-53`; `apps/web/src/styles.css` (`.forgot-password-layout` em coluna, em linha em `@media (min-width: 768px)`) |
| CA1 (tela): o link de demonstração para `/auth/reset-password?token=<token>` aparece na caixa de entrada de demonstração com o aviso "nenhum e-mail real foi enviado" e a validade de 1 hora | atendido | `forgot-password.html:58,70-79`; teste `forgot-password.spec.ts` "shows the single sentence and the 'Criar nova senha' link…" (confere o href `/auth/reset-password?token=tok-reset-1`) e "warns that no real e-mail was sent" |
| CA1: "Simular falha no envio" na caixa de demonstração | atendido | `forgot-password.html:60-68`; `forgot-password.ts` `onToggleFailure`; teste "toggles 'Simular falha no envio'…" |
| CA1: um novo pedido invalida o link anterior | fora desta tarefa (serviço, Tarefa 1) | a tela troca `demoMessage` a cada resposta |
| CA5 (tela): mesma frase com e sem conta, nenhuma mensagem na caixa de demonstração | atendido | `forgot-password.html:11-15,70-84`; `forgot-password.ts` `next:` em `onSubmit`; teste "shows the same sentence and no message in the demo mailbox…" |
| CA6 (pedido): informa a falha com a frase da spec, mantém o e-mail, permite tentar de novo | atendido | `forgot-password.html:5-9`; `forgot-password.ts` `error:`/`toMessage`; teste "shows the failure, keeps the e-mail and allows a new attempt" (confere a frase exata, o e-mail mantido, o botão habilitado e a segunda chamada concluída) |
| CA6: botão desabilitado durante o envio | atendido | `forgot-password.ts` `isSubmitDisabled`; teste "disables 'Enviar link' while the request is running" (Subject pendente, segundo clique não gera nova chamada) |
| CA8 (e-mail): "Informe seu e-mail." / "Informe um e-mail válido." e botão desabilitado | atendido | `forgot-password.ts` `emailError`, `isSubmitDisabled`; `forgot-password.html:30-37`; quatro testes do bloco CA8 |
| Abandono: com falha simulada ou conexão caída, a tela informa, mantém o e-mail e permite nova tentativa | atendido | mesma evidência do CA6 |
| Textos da tabela "Mensagens exibidas" | atendido | `REQUEST_DONE_MESSAGE` é idêntica à frase da spec. A frase de falha vem do serviço (`core/auth/auth.ts:95`) e é idêntica à da spec. As mensagens do campo são reaproveitadas da tela de entrada (US02) |

Testes: `npx ng test --watch=false` → 34 arquivos e 521 testes passaram, incluindo `forgot-password.spec.ts`.

## Apontamentos

Observações que não reprovam a tarefa:
- A mensagem genérica de defeito interno ("Algo deu errado ao enviar o link…") não está na tabela da spec. Está prevista no `plan.md` ("defeito interno vai para o `ErrorHandler` e a tela mostra uma mensagem genérica com uma ação (padrão da US02)"), então não conta como escopo inflado.
- O aviso aparece como "Ambiente de demonstração: Nenhum e-mail real foi enviado." O texto é o mesmo da spec, só com o "N" em maiúscula depois dos dois-pontos.
- Depois de um pedido bem-sucedido, se um pedido seguinte falhar, a mensagem anterior continua na caixa de demonstração. Isso é coerente com uma caixa de e-mail real e não contraria nenhum critério.

Arquivos revisados:
- `/home/user/bora-la-utfpr/apps/web/src/app/features/auth/forgot-password/forgot-password.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/auth/forgot-password/forgot-password.html`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/auth/forgot-password/forgot-password.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/auth/auth.routes.ts`
- `/home/user/bora-la-utfpr/apps/web/src/styles.css`
