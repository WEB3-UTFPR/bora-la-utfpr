# Parecer de Conformidade — Tarefa 4

**Veredito:** APROVADO

Issue #4, rodada 1. Diff conferido: `git diff --cached HEAD -- apps`, com mudanças em `apps/web/src/app/core/rides/ride.service.ts` e `ride.service.spec.ts`, os mesmos arquivos previstos no plano.
Testes da tarefa: `ride.service.spec.ts`, 120 de 120 passaram. Suíte inteira: 37 arquivos, 669 de 669 testes passaram. Lint: `All files pass linting.`

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA4 (confirmação): "se eu confirmar e ainda houver vaga, a reserva é criada e ocupa a vaga, e essa resposta vale como confirmação final de presença (`attendanceConfirmedAt` preenchido), sem outra pergunta" | atendido. `confirm` grava a reserva `confirmed` com `attendanceConfirmedAt = now` e passa o pedido para `accepted` | `ride.service.ts:282-306`, `:396-429`; `ride.service.spec.ts:1200-1253` |
| CA5: "meus outros pedidos ainda pendentes ou aguardando confirmação para o mesmo horário passam a 'Cancelado automaticamente'" | atendido. O teste cobre um pedido `pending` e um `awaiting-confirmation` no mesmo `departureAt`, os dois são cancelados, e o pedido de outro horário (`req-4`) não é tocado. O próprio pedido fica de fora do filtro | `ride.service.ts:432-470`; `ride.service.spec.ts:1200-1253`, `:1327-1360` |
| CA6 (passageiro): "eu recusei uma confirmação de última hora … o pedido passa a 'Recusado'" | atendido. `refuse` grava `declined` com `decidedAt`, sem reserva e sem cancelamento automático. Mostrar a situação ao motorista já é feito pela listagem existente (`situationOf`). A tela é de outra tarefa | `ride.service.ts:312-329`; `ride.service.spec.ts:1429-1446` |
| CA7: "quando … eu tentar confirmar, então o sistema impede, não cria reserva e mostra 'Não há mais vagas nesta viagem.' ou 'Esta viagem foi cancelada.'" | atendido. `seatRefusal` devolve `TRIP_FULL` e `TRIP_CANCELLED` para qualquer `status` diferente de `scheduled`, como diz a premissa da spec. As mensagens batem com a tabela "Mensagens exibidas". Nada é gravado: isso é conferido por `expectNothingWritten` e pelo `httpMock.verify()` do `afterEach` | `ride.service.ts:94-111`, `:298-301`; `ride.service.spec.ts:1255-1286` |
| CA8 (parte do serviço, citada no texto da tarefa): depois da saída não aceita mais confirmar nem recusar | atendido. Tanto `confirm` quanto `refuse` devolvem `TRIP_DEPARTED` na hora exata da saída e depois dela, sem gravar | `ride.service.ts:103-105`, `:322-324`; `ride.service.spec.ts:1288-1301`, `:1449-1465` |
| Abandono no meio: "se a segunda gravação falhar … a nova tentativa acerta o que ficou pela metade, sem criar reserva repetida" | atendido para a confirmação. Se a falha vem depois de gravar a reserva, a nova tentativa não faz outro POST. Se a falha é no cancelamento automático, a nova tentativa só refaz esse passo | `ride.service.ts:289-302`, `:403-428`; `ride.service.spec.ts:1303-1360` |
| CA12 (camada de serviço): falha de conexão ou servidor vira o erro de falha, sem disfarçar defeito | atendido. Em cada passo de `confirm` e `refuse`, a falha HTTP vira `RIDE_FAILED` com a mensagem da spec. Pessoa errada, situação inválida ou sessão ausente lançam `Error` e não fazem nenhuma gravação | `ride.service.ts:372-376`; `ride.service.spec.ts:1362-1427`, `:1467-1527` |
| CA1–CA3, CA9–CA11; CA4 e CA6 pelo lado do motorista; telas de CA6, CA8 e CA12 | fora desta tarefa | — |

## Apontamentos

Nenhum apontamento.
