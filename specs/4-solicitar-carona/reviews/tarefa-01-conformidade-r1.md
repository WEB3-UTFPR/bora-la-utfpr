# Parecer de Conformidade — Tarefa 1

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 (serviço): o pedido nasce "Pendente", com o `passengerId` da sessão e o `requestedAt`, e as vagas não mudam porque nenhuma reserva é criada (RN08) | atendido | `apps/web/src/app/core/rides/ride.service.ts:98-137`; teste em `ride.service.spec.ts:~118` (o corpo do POST é conferido campo a campo, e há `expectNone` em `/reservations` mais o `httpMock.verify()`) |
| CA2: vários pedidos pendentes em viagens com o mesmo `departureAt` convivem | atendido | `ride.service.ts` (a conferência de duplicidade filtra por `tripId` e `passengerId`, nunca pelo horário); teste em `ride.service.spec.ts:~140` (trip-a e trip-b com o mesmo `DEPARTURE`, as duas gravadas) |
| CA9: com um pedido ativo (`pending`/`awaiting-confirmation`) ou uma reserva na viagem, a resposta é `ALREADY_REQUESTED` com "Você já tem um pedido ou reserva nesta viagem." e nada é gravado | atendido | `ride.service.ts:30` (`ACTIVE_STATUSES`) e a checagem antes do POST; testes em `ride.service.spec.ts:~160-212`. O teste da reserva usa um pedido `accepted`, que não está entre os ativos, então prova que a reserva sozinha já bloqueia. Pedidos `declined`/`auto-cancelled` não bloqueiam, como o texto "pedido ativo" pede |
| Regra "a viagem é sua": `OWN_TRIP` com "Esta viagem é sua.", sem gravar | atendido | `ride.service.ts:47-50`; teste em `ride.service.spec.ts:~214` |
| Viagem cancelada ou que já saiu é barrada. Qualquer status diferente de `scheduled` conta como cancelada (premissa da spec), e a mensagem de saída é "Encerrado: a viagem já saiu." | atendido | `ride.service.ts:51-56`; testes em `ride.service.spec.ts:~230` (`cancelled`, `active`, `completed`) e `~246` (exatamente na hora e depois dela) |
| Falha de rede vira `RIDE_FAILED` com a mensagem da spec, nas três etapas (ler a viagem, conferir duplicidade, gravar) | atendido | `ride.service.ts:42-44` (`toRideFailed`); testes em `ride.service.spec.ts:~262-305` |
| Abandono: repetir o pedido depois de uma falha não duplica, porque o CA9 confere antes de criar | atendido | conferência feita antes do POST, em `ride.service.ts` (`requestRide`) |
| Dados de demonstração: conta `passageiro@demo.boralautfpr.com.br` com senha `demo1234`, e-mail confirmado, sem bloqueio e com perfil próprio; coleções `rideRequests` e `reservations` vazias | atendido | `db.json` (perfil `user-demo-passenger`, conta `auth-demo-passenger`, coleções no fim do arquivo). Calculei o SHA-256 de `salt + "demo1234"`: dá `8931f017…62e7`, igual ao `passwordHash` gravado |
| CA1 ("aparece em Pedidos recebidos / Meus pedidos"), CA3 a CA8, CA10 a CA12 | fora desta tarefa | ficam com as tarefas 2 em diante do `plan.md` |

Testes: `npx ng test --watch=false` passou inteiro, com 37 arquivos e 569 testes.

## Apontamentos

Nenhum.

Observações que não reprovam a tarefa (só registro, não pedem correção):
- `ride.model.ts` já declara tipos que só as próximas tarefas vão usar: `RideRequestSituation` (tarefa 2) e o código `TRIP_FULL` (tarefa 3). São só declarações de tipo, sem comportamento, e a spec pede esses dois itens. Por isso não considerei escopo inflado.
- `Reservation` grava `tripId` e `passengerId`, campos que a tabela do glossário (`docs/architecture.md:298`) não lista. A escolha está registrada e justificada no `plan.md:8`, que foi aprovado. Se isso diverge da arquitetura, quem julga é o revisor de código.
- Quando falta sessão ou permissão (RN03), o serviço lança um `Error` comum (defeito interno), e não um erro de negócio. Isso combina com a spec, que manda as telas desligar o botão, e os testes cobrem esse caminho.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.model.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.spec.ts
- /home/user/bora-la-utfpr/db.json
