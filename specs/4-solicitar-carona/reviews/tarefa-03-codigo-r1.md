# Parecer de Código: Tarefa 3

**Veredito:** APONTAMENTOS

Revisei o diff contra `05400b332c4a5b936fbc3506a314560e8f189687`. Ele está no índice e ainda não foi commitado. São 2 arquivos, os mesmos que o plano previa:
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.spec.ts

Verificação:
- `npx ng test --watch=false`: 37 arquivos e 636 testes passaram.
- `npx ng lint`: "All files pass linting".

O que conferi e está certo:
- **Camada (§2.1):** todo acesso fica no `RideService` (`core/`), com `inject()`, e as URLs vêm de `API_BASE_URL`. Nenhuma URL ou segredo foi escrito no código.
- **Glossário (§5.1):** os nomes batem com o glossário. `tripId` e `passengerId` na reserva foram desnormalizados de propósito, como o plano e o model já declaravam.
- **Erros:** só `HttpErrorResponse` vira `RIDE_FAILED`. Um defeito (quem decide não é o motorista, ou o pedido não está pendente) segue como `Error`, no mesmo padrão aceito na Tarefa 2.
- **`// TODO #22`:** está presente nos dois pontos sem transação.

## Apontamentos (bloqueiam)

1. **A nova tentativa depois de falha no auto-cancelamento nunca dá certo, e o RN09 fica descumprido para sempre.** Isso acontece em `ride.service.ts:336-341` (ordem dos passos em `confirmReservation`) junto com `ride.service.ts:299-301` (`assertPendingOnOwnTrip`).
   A sequência do aceite é esta: (1) POST da reserva, (2) PATCH do pedido para `accepted`, (3) leitura dos outros pedidos e (4) PATCHes `auto-cancelled`. Se (1) e (2) gravarem e (3) ou (4) falhar, o serviço devolve `RIDE_FAILED`, cuja mensagem diz "tente de novo". O teste "auto-cancelling another request" confirma que isso acontece. Na nova tentativa, o pedido já está `accepted`. Aí `assertPendingOnOwnTrip` lança um `Error` comum ("Decisão sobre o pedido …, que está accepted"), e o passo de auto-cancelamento nunca roda de novo.
   Regra violada: architecture §2.1, "Respostas e erros". O Service entrega erro normalizado (`code`/`message`) e a interface "permite nova tentativa quando aplicável". Aqui o próprio Service manda tentar de novo, e a tentativa devolve um erro fora do formato. Também contraria o pedido da spec em "Abandono no meio": "a nova tentativa acerta o que ficou pela metade". Hoje isso só vale para a falha entre (1) e (2), que é o único caso testado.
   Prejuízo concreto: os outros pedidos do passageiro no mesmo horário continuam `pending`/`awaiting-confirmation`. Outro motorista pode aceitar um deles, e o passageiro fica com duas reservas confirmadas no mesmo horário (RN09/CA5). Basta uma queda de rede no meio do aceite, e nada na interface corrige depois.
   Faltam duas coisas. A primeira é um caminho de retomada: por exemplo, aceitar a nova tentativa quando o pedido já está `accepted` com reserva gravada e só completar o passo (3)/(4), ou reordenar os passos para que a mudança de status seja a última gravação. A segunda é o teste dessa nova tentativa.

## Sugestões (não bloqueiam)

- **Reserva órfã atravessando os 15 minutos.** Um caso de borda em `ride.service.ts:234-238`. A primeira tentativa grava a reserva, o PATCH falha, e a nova tentativa só chega com 15 minutos ou menos para a saída. Nesse caso, o pedido vai para `awaiting-confirmation`, mas a reserva órfã continua `confirmed` e ocupa a vaga. O `seatRefusal` só a ignora para este pedido, e as buscas de vagas de outras pessoas a contam. A Tarefa 4 não a duplica (`alreadySaved`), mas até lá a vaga aparece como ocupada. Vale decidir o tratamento disso junto com o apontamento 1.
- **Verificação repetida.** `seatRefusal` (`ride.service.ts:100-105`) repete, linha a linha, as verificações de `scheduled` e de saída que `tripRefusal` faz. Dá para extrair uma função `tripClosed(trip, now)` e usá-la nas duas, para a regra de "viagem cancelada = status diferente de `scheduled`" morar num lugar só.
- **Parâmetro preparado para a Tarefa 4.** O parâmetro `attendanceConfirmedAt` de `confirmReservation` (`ride.service.ts:318`) hoje só recebe `null`. Ele foi feito para a Tarefa 4, e o comentário já avisa. Se a Tarefa 4 mudar de rumo, sobra um parâmetro sem uso. É aceitável porque o plano prevê esse uso.
- **Parâmetro booleano.** `loadForDecision(requestId, withReservations: boolean)` (`ride.service.ts:268-271`) recebe um flag que muda o que a função busca. Funciona, mas um `true`/`false` solto na chamada não diz nada a quem lê. Um nome no lugar da chamada ou dois métodos pequenos deixariam isso mais claro.
- **Nome que não diz o que faz.** `idsFilter(ACTIVE_STATUSES)` (`ride.service.ts:356`) usa uma função chamada "ids" para montar um filtro de status. Algo como `inFilter` descreveria melhor o que ela faz.
- **Teste de falha em cada passo.** No teste de `RIDE_FAILED` do aceite (`ride.service.spec.ts`, it.each "should turn a failure while %s"), o `httpMock.match(confirmedOnTrip)` existe só para não deixar sobrar uma requisição quando a falha é no passo 0. Funciona, mas é um pouco frágil. Trocar a ordem do `forkJoin` muda o comportamento sem mudar o contrato. Não bloqueia, porque continua testando o contrato de URLs do json-server (§5), como nas tarefas anteriores.

## Observações fora do escopo deste diff
- Nada novo além da observação da Tarefa 2: o `coerceValue` do json-server 1.0.0-beta.15 converte em número os valores de filtro que parecem números, então ids só com dígitos no `db.json` podem não casar.
