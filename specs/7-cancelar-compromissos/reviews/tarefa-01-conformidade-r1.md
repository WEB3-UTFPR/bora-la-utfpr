# Parecer de Conformidade — Tarefa 1

**Veredito:** APONTAMENTOS

Rodei `npm run test:ci` e tudo passou: 40 arquivos, 795 testes, nenhuma falha. Li o diff inteiro em relação a `894bb25` (trabalho no índice, ainda sem commit). Nenhum arquivo foi alterado.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 (serviço, pedido pendente): grava o cancelamento com alvo = pedido, `tripId` nulo, `actorId` = passageiro, motivo, `isAutomatic: false`, `isLate: false`; depois muda o pedido para `cancelled`; sem infração e sem mexer em `users` | atendido | `apps/web/src/app/core/rides/cancellation.service.ts:124-146`; teste em `cancellation.service.spec.ts:131-165` (PATCH só sai depois do POST; `expectNone` para `/infractions` e `/users`) |
| CA1 (situação "Cancelado por você" / "Cancelado pelo passageiro: <motivo>") | fora desta tarefa (tarefas 3 e 4). O rótulo provisório "Cancelado" que a tarefa prevê está presente | `apps/web/src/app/core/rides/ride.model.ts:56-57`, `apps/web/src/app/features/my-trips/my-trips-page.ts:41`, `my-trips-page.spec.ts:401-410` |
| CA6: "", "   ", "não vou" e "não  vou " são inválidos e "não vou conseguir" é válido (`hasValidReason`) | atendido | `apps/web/src/app/core/rides/cancellation-reason.ts:9-11`, `cancellation-reason.spec.ts:4-16` |
| CA6: motivo inválido dá `INVALID_REASON`, nada é gravado, com o texto exato da mensagem | atendido | `cancellation.service.ts:101-103`; teste `cancellation.service.spec.ts:175-187` (`expectNone(() => true)`, nenhuma chamada HTTP) |
| CA11: pedido já cancelado dá `ALREADY_CANCELLED` com "Este compromisso já foi cancelado." e nada é gravado | parcialmente atendido (ver apontamento 1) | `cancellation.service.ts:111-115`, teste `:189-200` |
| CA11: saída já passada dá `TRIP_DEPARTED` e nada é gravado; o limite (saída = agora) também é testado | atendido | `cancellation.service.ts:60-62,116-118`, teste `:202-214` |
| Tarefa: pedido de outra pessoa é tratado como defeito (`Error`, não erro normalizado) | atendido | `cancellation.service.ts:108-110`, teste `:217-225` |
| CA10 (base): falha de rede ou servidor vira `RIDE_FAILED` (status 0 e 500, ao ler e ao gravar); se a gravação do cancelamento falha, o pedido não é alterado | atendido | `cancellation.service.ts:56-58`, testes `:239-267` |
| CA10 (base): a nova tentativa depois de falha no passo do pedido reaproveita o cancelamento já gravado, sem POST repetido | atendido | `cancellation.service.ts:132-138`, teste `:269-291` |
| Contrato do `db.json`: coleções vazias `cancellations` e `infractions`; `RideRequestStatus` ganha `cancelled` | atendido | `db.json:262-263`, `ride.model.ts:11` |
| Glossário (`docs/architecture.md` §5.1): `Cancellation` com `actorId`, `tripId`/`rideRequestId`, `reason`, `cancelledAt`, `isAutomatic` | atendido. O `isLate` a mais vem do plano | `apps/web/src/app/core/rides/cancellation.model.ts:11-22` |
| Escopo: nada além do previsto. Tirar os espaços das pontas do motivo (`reason.trim()`) e tratar a falta de sessão como defeito cabem no RN14 e no padrão de erros da US08; não são escopo inflado | atendido | `cancellation.service.ts:100,127` |

## Apontamentos
1. **Pedido cancelado automaticamente não dá "já cancelado": dá defeito interno** — `apps/web/src/app/core/rides/cancellation.service.ts:111` e `:119`
   Critério violado: CA11, "Dado um pedido, reserva ou viagem ... que já foi cancelado, quando alguém tentar cancelar, então nada é gravado e a tela mostra 'Este compromisso já foi cancelado.'"
   Evidência: só `request.status === 'cancelled'` vira `ALREADY_CANCELLED` (linha 111). Um pedido que, ao ser relido, está `auto-cancelled` (o "cancelamento automático" da US08/CA9) passa por essa checagem e cai em `throw new Error(...)` na linha 119. O resultado é um defeito interno com mensagem genérica, em vez de "Este compromisso já foi cancelado.". Isso acontece de verdade: o serviço relê o pedido justamente para decidir pelo que está gravado e não pelo que a tela mostrava (comentário em `:150-153`). Basta a tela ainda mostrar "Pendente" quando o passageiro confirmou outra reserva no mesmo horário, por exemplo em outra aba. Nada é gravado nesse caminho, então o problema é só a mensagem e o código de erro. Nenhum teste cobre `auto-cancelled` em `cancellation.service.spec.ts`.

Observação, sem apontamento: um pedido relido como `declined` ou `awaiting-confirmation` (mudado pelo motorista depois de a tela carregar) também cai no defeito da linha 119. A spec não define a mensagem para esses casos, então deixo só o registro para o usuário decidir.

Arquivos relevantes:
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.service.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation-reason.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.model.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.model.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/my-trips/my-trips-page.ts
- /home/user/bora-la-utfpr/db.json
