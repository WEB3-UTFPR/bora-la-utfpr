# Parecer de Conformidade — Tarefa 4

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Onde o passageiro cancela: "Cancelar" só em "Pendente" e "Confirmado"; "Aguardando sua confirmação" continua com "Recusar" | atendido | apps/web/src/app/features/my-trips/my-trips-page.html:100-111; teste my-trips-page.spec.ts:740 (e :480, nenhum "Cancelar" em aguardando) |
| CA1: pedido pendente cancelado com motivo; "Cancelado por você" para o passageiro; mensagem "Pedido cancelado." | atendido | my-trips-page.ts:71-84 (`situationLabel`), :86-90 (`cancelledMessage`), :227-240 (`onConfirmCancel`); teste spec.ts:765 |
| CA1/CA2: motorista vê "Cancelado pelo passageiro: <motivo>" em "Pedidos recebidos" | atendido | my-trips-page.html:20; teste spec.ts:189 |
| CA2: reserva confirmada cancelada; mensagem "Reserva cancelada. O motorista foi avisado." | atendido | my-trips-page.ts:86-90; teste spec.ts:783 |
| CA6: motivo com menos de 3 palavras ("", só espaços, "não vou") não envia e mostra "Informe um motivo com pelo menos três palavras." | atendido | cancel-reason-dialog.ts:33-35 (usa `hasValidReason`, a mesma regra do serviço), :82-90; cancel-reason-dialog.html:21-25; testes cancel-reason-dialog.spec.ts (it.each com '', '   ', 'não vou', 'não vou ') e my-trips-page.spec.ts:812 |
| CA7 (aviso): mensagem da infração somada à de sucesso quando o serviço informa infração | atendido | my-trips-page.ts:86-90; teste spec.ts:798 (texto exato concatenado) e :783 (sem aviso quando não há infração) |
| CA10 (tela): falha de conexão informa, mantém a situação (sem recarregar), permite nova tentativa; botão desabilitado durante o envio | atendido | my-trips-page.ts:184, :218-224, :300-310; html:108; testes spec.ts:864 e :883 |
| CA11 (tela do passageiro): "Este compromisso já foi cancelado." e "Encerrado: a viagem já saiu." mostrados e lista recarregada | atendido | my-trips-page.ts:306-309 (mensagem vem do serviço: cancellation.service.ts:17, ride.service.ts:21, textos idênticos à spec); teste spec.ts:839 |
| Abandono no meio: fechar a caixa sem confirmar não grava nada | atendido | cancel-reason-dialog.ts:92-94; testes cancel-reason-dialog.spec.ts ("should close without sending anything…", "should start with an empty reason every time it opens") e my-trips-page.spec.ts:823 |
| Caixa: "Apenas hoje" só aparece quando pedida | atendido | cancel-reason-dialog.html (bloco `@if (offerOnlyToday())`), cancel-reason-dialog.ts:49, :89; testes "should not offer…" e "should offer… when asked" |
| CA3 (só o rótulo "Viagem cancelada pelo motorista: <motivo>" em "Meus pedidos" e "Cancelado por você" para o motorista) | atendido (rótulo); o cancelamento da viagem fica nas Tarefas 5 e 8 | my-trips-page.ts:76-79; testes spec.ts:189 e :436 |
| CA4, CA5, CA8, CA9 | fora desta tarefa | — |

Testes: `npm run test:ci` passou com 41 arquivos e 832 testes. Todos os testes novos rodam e as asserções conferem os textos exatos da tabela "Mensagens exibidas" e o número de chamadas ao serviço. Não encontrei asserção que só teste o mock.

Observações que não reprovam a tarefa:
- `UNEXPECTED_CANCEL_ERROR_MESSAGE` (my-trips-page.ts:43-44) não está na tabela de mensagens da spec. O plano autoriza essa mensagem genérica para defeito interno ("padrão da US08"), então não é escopo inflado.
- Os títulos da caixa, "Cancelar pedido" e "Cancelar reserva" (my-trips-page.ts:188-190), e os rótulos "Voltar" e "Confirmar cancelamento" não estão na spec. São só textos que a interface precisa para funcionar e não mudam o comportamento.
- O diff tocou só nos arquivos previstos para a tarefa.

## Apontamentos

