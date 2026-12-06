# Parecer de Conformidade — Tarefa 5

**Veredito:** APROVADO

Diff revisado: `git diff b65146174fe8834ad99b73649ed12502be916f52`, com 11 arquivos alterados. Rodei `npx ng test --watch=false` em `/home/user/bora-la-utfpr/apps/web`: 10 arquivos de teste e 79 testes passaram, nenhum falhou.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA4: tocar num resultado leva a `/trips/<id>` | atendido | `apps/web/src/app/features/trips/trips-page.html` (o resultado virou link para `['/trips', trip.id]`); o teste confere o `href` `/trips/trip-1` e `Router.url` depois do clique, em `apps/web/src/app/features/trips/trips-page.spec.ts` ("should take me to /trips/<id>…") |
| CA4: rota `/trips/:tripId` com o `tripId` chegando pelo `input()` | atendido | `apps/web/src/app/features/trips/trips.routes.ts` (rota `:tripId`); `withComponentInputBinding` está em `apps/web/src/app/app.config.ts:13`; `apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts` (`input.required<string>()`); o teste usa `RouterTestingHarness` em `trip-detail-page.spec.ts` |
| CA4: mostra origem, destino, data, horário de saída e vagas disponíveis | atendido | `apps/web/src/app/features/trips/trip-detail/trip-detail-page.html`; o teste confere os valores na tela (`15/01/2099`, `07:30`, `3 vagas disponíveis`) |
| CA4: placa e cor não chegam à tela | atendido | `toPublicTrip` em `apps/web/src/app/core/trips/trip.service.ts` copia só os campos públicos; o fixture `baseRecord` do teste do service inclui placa e cor, e o teste prova que somem; o teste da página prova que `XYZ9K88` e `Branco` não aparecem |
| CA4: trajeto no mapa | fora desta tarefa | Tarefa 6 |
| CA5: link direto para viagem cancelada, lotada, já saída ou 404 mostra "Esta carona não está mais disponível." com o link "Voltar para a busca" | atendido | `isAvailable` e `getPublicTrip` em `apps/web/src/app/core/trips/trip.service.ts`; testes do service cobrem os três casos (`it.each`) e o 404; testes da página cobrem a viagem cancelada (mensagem, link com `href="/trips"`, sem "Tentar novamente") e o 404 |
| CA7 no detalhe: falha de consulta mostra a mensagem de falha com "Tentar novamente", e tentar de novo recarrega | atendido | `trip-detail-page.html` (bloco `role="alert"`); `onRetry` dispara a consulta de novo; o teste clica no botão e prova a nova requisição e o conteúdo carregado; os testes do service separam erro de rede e 500 (`NETWORK_ERROR`) do 404 (`TRIP_UNAVAILABLE`) |
| Abandono: resposta que chega depois de sair da tela é descartada, e um link de viagem indisponível mostra o aviso em vez de dados velhos | atendido | `toSignal` junto com `switchMap` em `trip-detail-page.ts` (encerra com o componente); o estado `unavailable` não renderiza dados da viagem, e o teste confere que "Centro, Guarapuava" não aparece |
| CA9 (lembrar a busca) e CA10 (mapa) | fora desta tarefa | Tarefas 7 e 6 |

## Apontamentos

Nenhum. O diff não traz nada que a spec não peça. Duas mudanças ficaram fora da lista de arquivos previstos e conferem com as notas do despacho:
- `apps/web/src/app/core/trips/trip.model.ts`: só ganha o código de erro `TRIP_UNAVAILABLE`.
- `apps/web/src/app/features/trips/trips-page.ts`: só importa `RouterLink`.

Os termos do código (`Trip`, `departureAt`, `offeredSeats`, `licensePlate`, `color`) batem com o glossário em `docs/architecture.md` §5.1.
