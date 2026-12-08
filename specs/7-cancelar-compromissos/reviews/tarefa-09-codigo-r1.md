# Parecer de Código — Tarefa 9

**Veredito:** COM APONTAMENTOS

Testes: `npm run test:ci` passou (41 arquivos, 887 testes). Lint: `npm run lint` sem erros.

## Apontamentos (bloqueiam)

1. **O cancelamento já gravado é reaproveitado sem conferir `isAutomatic`, nos dois sentidos** — `apps/web/src/app/core/rides/ride.service.ts:560-565` (`saveAutomaticCancellations`), que interage com `apps/web/src/app/core/rides/cancellation.service.ts:375-377` e `:310-312` (`loadRequest`, depois `carryOut` com `existing[0]`)
   Regra violada: `docs/architecture.md` §2.1, Operações atômicas: "repetir uma operação já concluída não pode duplicar seus efeitos". A nova tentativa só pode reaproveitar o registro da **mesma** operação. O §5.1 diz que `Cancellation` guarda `actorId`, `reason` e `isAutomatic`, e o spec (Registro e infração, CA10) exige que o registro diga quem cancelou, o motivo e se foi automático.
   Prejuízo concreto: este diff grava o cancelamento automático **antes** do `PATCH` do pedido. Se esse `PATCH` falhar, o pedido continua `pending` ou `awaiting-confirmation` e aparece como ativo para o passageiro (CA10). Isso abre dois casos:
   - (a) O passageiro cancela esse pedido pela tela. O `cancelRequest` encontra o registro automático por `cancellations?rideRequestId=`, reaproveita esse registro (`existing.length > 0 ? of(existing[0])`) e não grava o dele. O pedido termina `cancelled`, mas o registro fica sem autor e sem motivo, com `isAutomatic: true`. O motivo digitado se perde, e o histórico de "Meus pedidos" (`cancellationsOf`, `ride.service.ts:~760`) mostra um cancelamento automático.
   - (b) O caso inverso. Um cancelamento manual teve o `PATCH` final interrompido, e depois o passageiro confirma outra reserva no mesmo horário. O `saveAutomaticCancellations` encontra o registro manual, não grava o automático e marca o pedido `auto-cancelled`. A situação do pedido passa a contradizer o registro.
   Em nenhum dos dois casos nasce erro ou teste falhando: o defeito só aparece nos dados. Cada um dos dois lados precisa filtrar o registro pelo tipo da operação (`isAutomatic`) antes de reaproveitar.

## Observações fora do escopo deste diff
- Nenhuma.
