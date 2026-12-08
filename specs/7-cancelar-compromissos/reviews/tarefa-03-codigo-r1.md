# Parecer de Código — Tarefa 3

**Veredito:** APROVADO

Verificações feitas: o diff inteiro contra `86fc54dd28585d81f06fd41fca415c5d8e837af9` (5 arquivos de código e `plan.md`), `npm run test:ci` (40 arquivos, 810 testes passando), `npm run lint` (sem erros) e `prettier --check` nos arquivos alterados (sem erros).

## Apontamentos (bloqueiam)

Nenhum.

Conferi estes pontos contra `docs/architecture.md` e `.agents/rules/01-angular-strict-rules.md`:
- **Camadas (§2.1, §3):** a leitura de `/cancellations` fica no `RideService` (`ride.service.ts:717-730`). A página só troca os textos do `Record<RideRequestSituation, string>` (`my-trips-page.ts:41-43`) e não importa nada de outra feature.
- **Erros (§2.1, "Respostas e erros"):** falha de rede ao ler os cancelamentos passa pelo `catchError(toRideFailed)`, que já existia em `listMyRequests`/`listReceivedRequests`, e vira `RIDE_FAILED`. Há teste para isso (`ride.service.spec.ts`, "should turn a failure while reading the cancellations into RIDE_FAILED"). Um pedido `cancelled` sem cancelamento gravado gera `Error` e vai como defeito (`ride.service.ts:142`). É o mesmo padrão de "pedido sem viagem" (`ride.service.ts:664`), então nenhum erro é engolido.
- **Tipagem estrita:** não há `any`. `situationOf` passou a receber `Exclude<RideRequestStatus, 'cancelled'>` (`ride.service.ts:114`). Assim o compilador impede que um `cancelled` caia na situação genérica.
- **Sem URL nem segredo no código:** usa o `API_BASE_URL` injetado e o `idsFilter` que já existia, que tira repetidos e codifica os ids.
- **Duplicação:** procurei no repositório. A regra "o alvo do cancelamento diz quem cancelou" só existe em `shownCancellation`. O `CancellationService` lê `/cancellations?rideRequestId=` para outra coisa: reaproveitar o registro na nova tentativa (CA10).
- **Acoplamento dos testes:** os testes novos usam o helper `shown()` e comparam só `id`, `situation` e `cancellationReason`. As URLs esperadas seguem o padrão do arquivo, e `expectOne` por URL não depende da ordem das requisições.

## Sugestões (não bloqueiam)

- `ride.service.ts:694-699`: o spread com ternário dentro do literal do `RideRequestSummary` é difícil de ler. Uma função `shownSituation(request, trip, now, cancellations)`, que decida entre `shownCancellation` e `situationOf` e devolva o par `situation`/`cancellationReason`, deixaria o `map` mais limpo. É só legibilidade, não há prejuízo concreto.
- `ride.service.ts:717-730`: a leitura `cancellations?tripId:in=` sai mesmo quando todos os pedidos cancelados já têm cancelamento próprio. O custo é uma requisição a mais, e a explicação de por que são duas leituras está no comentário. Pode ficar como está até a E3 (`TODO #22`).
- `ride.service.ts:138`: a busca por `tripId` não confere se `rideRequestId` é nulo. Hoje isso está certo, porque cada cancelamento tem um alvo só (`cancellation.model.ts`). Se algum dia um registro tiver os dois campos, a regra do comentário quebra em silêncio. Um teste da forma "registro com alvo no pedido de outro pedido da mesma viagem não conta como cancelamento do motorista" fixaria esse limite.

## Observações fora do escopo deste diff

- O diff altera `specs/7-cancelar-compromissos/plan.md:42` ("Arquivos previstos" da Tarefa 3 passa a incluir `features/my-trips/my-trips-page.ts` e `.spec.ts`). O texto que recebi no despacho já traz essa redação, então parece decisão do usuário. Mesmo assim, vale ele confirmar que a mudança foi autorizada, porque `utf-rules.md` §3 proíbe agente de alterar o plano por conta própria.
- Para a Tarefa 9: os cancelamentos automáticos vão gravar `rideRequestId` como alvo. Eles só não aparecem como `cancelled-by-passenger` porque o pedido continua com status `auto-cancelled`, e `shownCancellation` só roda para `cancelled`. Se a Tarefa 9 mudar esse status, a regra de `ride.service.ts:130-143` passa a mostrar o automático como cancelamento do passageiro.
- Os rótulos de `my-trips-page.ts:41-43` são provisórios e estão marcados como tal; a Tarefa 4 os substitui ("Cancelado por você" e o motivo para a outra pessoa).

Arquivos relevantes:
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.model.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/my-trips/my-trips-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/my-trips/my-trips-page.spec.ts
- /home/user/bora-la-utfpr/specs/7-cancelar-compromissos/plan.md
