# Parecer de Código: Tarefa 3, rodada 2

**Veredito:** APROVADO

Revisei o diff inteiro contra `05400b332c4a5b936fbc3506a314560e8f189687`, limitado a `apps`. O diff está no índice e ainda não foi commitado. Ele toca só os 2 arquivos que o plano prevê:
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.spec.ts

Verificação:
- `npx ng test --watch=false`: 37 arquivos e 638 testes passaram. Na rodada 1 eram 636. Os 2 testes novos são as novas tentativas de A e B.
- `npx ng lint`: "All files pass linting".

## Conferência das correções aceitas na rodada 1

**A. Nova tentativa depois de falha no cancelamento automático:** corrigido.
- Em `ride.service.ts:232-237`, `accept` não usa mais `assertPendingOnOwnTrip`. Agora ele aceita dois casos: `pending`, ou `accepted` com reserva confirmada deste mesmo pedido.
- Em `confirmReservation` (`ride.service.ts:334-361`), a nova tentativa pula o que já foi gravado (o POST quando `alreadySaved`, e o PATCH quando o pedido já está `accepted`). Depois ela sempre refaz o passo de cancelamento automático. Esse passo só filtra pedidos ainda ativos, então repetir não duplica efeito.
- Isso cumpre o §2.1 do architecture.md em dois pontos:
  - "repetir uma operação já concluída não pode duplicar seus efeitos";
  - "permite nova tentativa quando aplicável": a mensagem de `RIDE_FAILED` agora diz a verdade.
- O teste `ride.service.spec.ts:992` cobre o cenário exato do apontamento: a falha acontece com o pedido já `accepted`, a nova tentativa só cancela automaticamente e não chama `POST /reservations` nem `PATCH` em `req-1`.
- O caso de defeito continua protegido. Um pedido `accepted` sem reserva gravada ainda lança `Error` (`ride.service.spec.ts:1073`, com `reservations` vazio). Assim, o relaxamento não abriu caminho para aceitar duas vezes um pedido que não ficou pela metade.

**B. Nova tentativa com 15 minutos ou menos e reserva já gravada:** corrigido.
- Em `ride.service.ts:243`, a condição `!reserved && timeLeft <= LAST_MINUTE_MS` faz a nova tentativa completar o aceite em vez de gravar `awaiting-confirmation`. O pedido não fica mais preso ao lado de uma reserva confirmada.
- O comentário em `ride.service.ts:230-231` registra o motivo: a decisão foi tomada com mais de 15 minutos.
- O teste `ride.service.spec.ts:968` cobre o caso.
- Se completar como `accepted`, e não desfazer a reserva órfã, é a leitura certa do CA4 e do "Abandono" da spec, isso cabe ao revisor de conformidade julgar. Do ponto de vista de código, a solução é consistente e não deixa estado incoerente.

**As correções não trouxeram problemas novos:**
- A camada continua igual: tudo no `RideService`, com `inject()` e `API_BASE_URL`, sem URL ou segredo escrito no código.
- Os erros seguem o padrão: só `HttpErrorResponse` vira `RIDE_FAILED`, e o resto é `Error` de defeito.
- O `// TODO #22` está nos dois pontos sem transação, e o texto foi atualizado para descrever a nova tentativa.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

- **A mesma conta feita duas vezes.** `reserved` (`ride.service.ts:232`) e `alreadySaved` (`ride.service.ts:334`) fazem o mesmo `reservations.some(saved => saved.rideRequestId === request.id)`. Passar o resultado para `confirmReservation` deixaria uma única definição de "reserva deste pedido já gravada". Hoje as duas batem, mas é o tipo de regra que pode divergir quando a Tarefa 4 reutilizar `confirmReservation`.
- **Mensagem de defeito duplicada.** O `throw` de `ride.service.ts:236` repete, palavra por palavra, o de `assertPendingOnOwnTrip` (`ride.service.ts:313`). Agora esse método só atende `decline`. Não há prejuízo funcional, só duas cópias da mesma mensagem.
- Continuam valendo as sugestões da rodada 1 que não foram promovidas: a verificação repetida entre `seatRefusal` e `tripRefusal`, o booleano em `loadForDecision`, o nome `idsFilter` e o `httpMock.match` no it.each de falhas.

## Observações fora do escopo deste diff

- Continua valendo a observação das Tarefas 2 e 3 (r1): o `coerceValue` do json-server 1.0.0-beta.15 converte em número os valores de filtro que parecem números. Por isso, ids só com dígitos no `db.json` podem não casar.
