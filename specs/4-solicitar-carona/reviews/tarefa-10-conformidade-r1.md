# Parecer de Conformidade — Tarefa 10

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1: o pedido nasce "Pendente", aparece em "Meus pedidos" e em "Pedidos recebidos" do motorista, e as vagas não mudam | atendido | `apps/web/src/app/app.spec.ts:982-1005`: o `db.rideRequests` fica com um único pedido `pending` de `user-bia`; não há nenhuma reserva; "Pendente" aparece nas duas listas; a busca continua com "3 vagas disponíveis" depois do pedido (linha 1000) |
| CA1 / regra "cada pessoa vê só o primeiro nome da outra" (pela tela) | atendido | `app.spec.ts:993` mostra "Ana"; `app.spec.ts:1004-1005` mostra "Bia" e não mostra "Lima" |
| CA3: o aceite com mais de 15 min deixa o pedido "Confirmado", cria a reserva, e as vagas caem uma unidade na busca e no detalhe | atendido | `app.spec.ts:1008-1031`: exatamente uma reserva `confirmed` com `attendanceConfirmedAt: null`; a busca passa de 3 para "2 vagas disponíveis" (1020, 1027); o detalhe mostra "Vagas" = "2 vagas disponíveis" (1031) |
| CA10: o passageiro confirmado vê a placa completa e a cor no detalhe antes da saída | atendido | `app.spec.ts:1029-1030`: "Placa" = `ABC1D23` e "Cor" = `Prata`; antes de pedir, a placa não aparece (981) |
| CA4: o aceite com 15 min ou menos deixa o pedido "Aguardando sua confirmação" sem ocupar vaga; a confirmação cria a reserva com `attendanceConfirmedAt` | atendido | `app.spec.ts:1053-1059`: a situação é "Aguardando sua confirmação", `reservations` continua vazio e a busca continua com "3 vagas disponíveis"; `app.spec.ts:1067-1078`: depois de "Confirmar", o pedido fica "Confirmado" e há uma única reserva com `attendanceConfirmedAt` igual ao relógio dos pedidos; a busca cai para 2 vagas (1081) |
| CA5: o outro pedido do mesmo horário vira "Cancelado automaticamente", sem punição | atendido | `app.spec.ts:1069-1070`: "Cancelado automaticamente" com o texto "Sem punição"; a outra viagem continua com todas as vagas (1082) |
| CA2: vários pedidos pendentes no mesmo horário convivem (é a base do segundo caminho) | atendido | `app.spec.ts:1041-1046` e 1057/1066: os dois pedidos ficam "Pendente" ao mesmo tempo |
| Plano, Tarefa 10: só `app.spec.ts` alterado | atendido | `git diff --cached HEAD --stat -- apps`: só `apps/web/src/app/app.spec.ts` foi alterado (+417/-1) |
| Os testes rodam | atendido | `app.spec.ts`: 18/18 passam; a suíte inteira passa (759/759, 38 arquivos); `ng lint` não aponta nada |

Observações (nenhuma delas é apontamento):
- Os dois caminhos passam pelas telas reais, pelo roteador e pelos services reais (`RideService`, `TripService`, `AuthService`). Só o HTTP é simulado (`answerFromDb`), e ele grava em `db` em memória. Por isso as asserções sobre `db['rideRequests']` e `db['reservations']` provam o que o app de fato gravou. Não é mock testando mock.
- Nesta tarefa, o lado negativo do CA10 só foi conferido para o passageiro antes de pedir, e não para o passageiro com pedido pendente. Isso não falta à Tarefa 10, porque o plano dela pede só o caminho positivo pelas telas. Os casos negativos (visitante, motorista de outra viagem, passageiro pendente) são da Tarefa 9, já concluída.
- A ida do visitante para `/auth/sign-in?returnUrl=...` (linhas 968-975) é do CA11, que já é da spec. Ela só serve para chegar ao início do caminho, e o teste não acrescenta nenhum comportamento de produção. Não aumenta o escopo.

## Apontamentos
