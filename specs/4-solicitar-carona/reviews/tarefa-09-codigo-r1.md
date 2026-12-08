# Parecer de Código: Tarefa 9 (Issue #4, rodada 1)

**Veredito:** APONTAMENTOS

O que foi revisado: `git diff --cached HEAD -- apps`, com 5 arquivos (`core/rides/ride.service.ts` e `.spec.ts`; `features/trips/trip-detail/trip-detail-page.ts`, `.html` e `.spec.ts`). A régua foi `docs/architecture.md`.

O que foi verificado:
- Suíte inteira (`npx ng test --watch=false`): 38 arquivos, 754 testes, todos passando.
- `npx ng lint`: nenhum problema.
- `prettier --check` nos arquivos alterados: nenhum problema.

## Separação entre dados públicos e privados (foco pedido)

Neste ponto a separação está correta para o MVP:
- O `PublicTrip` não ganhou placa nem cor. O `TripService.getPublicTrip` não foi tocado.
- Placa e cor só saem por um método próprio, `RideService.confirmedVehicle`. Ele lê o `/vehicles/:id` por um tipo `VehicleRecord` reduzido e devolve só `{ plate, color }`. `userId` e `passengerCapacity` não passam para a tela.
- A ordem das leituras é a mais restritiva. Primeiro vem a reserva confirmada da pessoa da sessão. Sem reserva, o método não lê nem a viagem nem o veículo. Depois vem a hora da saída, e só então o veículo. Os testes provam isso com `expectNone`.
- A tela não consulta para visitante nem para o motorista da própria viagem.
- O §2.1 diz que "a proteção ocorre no banco, não por ocultação na tela". Hoje a conferência é só do app, mas isso está declarado no `// TODO #22` (RLS e exposição seletiva de colunas na E3). Isso bate com a divisão por fase do §2 ("O MVP não oferece as garantias de segurança … da E3"). Não reprova.

## Apontamentos (bloqueiam)

**A. A placa aparece sem o `LicensePlatePipe`, que é o formatador de placa já registrado no projeto.** Local: `apps/web/src/app/features/trips/trip-detail/trip-detail-page.html:36` (`{{ vehicle.plate }}`).
- Regra violada: o §2 pede "Pipes para formatação" (ID8). O §6, em "Apoio da US04", registra o `LicensePlatePipe` em `shared/pipes/` como o formatador de placa. Todos os outros lugares que mostram placa usam esse pipe: `vehicles-page.html:57` e `trip-form-page.html:252,255`.
- Prejuízo concreto: uma placa no padrão antigo, como `ABC1234`, aparece como `ABC-1234` em "Meus veículos" e na publicação, mas como `ABC1234` no detalhe da viagem. É justamente a tela que o passageiro usa para achar o carro na rua. A regra de formatação fica com duas versões, e qualquer mudança no pipe não chega nesta tela.
- O teste da página usa `XYZ9K88`, uma placa Mercosul que o pipe devolve igual. Por isso a diferença não aparece nos testes. Falta um caso com placa no padrão antigo.

**B. Quando a consulta de placa e cor falha, a falha é engolida sem nenhum aviso, e o teste fixa esse comportamento.** Local: `apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts:113-129` (o `catchError` devolve `of(null)` quando o erro é `RIDE_FAILED`). O teste que fixa isso é `trip-detail-page.spec.ts`, "should keep the trip without plate or color, and without an alert, when the query fails".
- Regra violada: o §2.1 ("Respostas e erros") diz que a interface "mostra a mensagem e permite nova tentativa quando aplicável". A lista do que reprova do revisor também inclui "tratamento de erro que engole a falha silenciosamente".
- Prejuízo concreto: o passageiro confirmado, depois de uma falha de rede, vê a mesma tela de quem não tem reserva. Ele não consegue distinguir "não fui confirmado" de "não carregou". A única forma de tentar de novo é recarregar a página. O "Tentar novamente" da tela (`onRetry`) até refaz a consulta, porque o `trip` volta a emitir, mas ele só aparece quando a viagem inteira falha.
- Para a triagem: a spec não traz texto para essa falha. A tabela "Mensagens exibidas" e o CA12 cobrem só pedir, aceitar, recusar e confirmar. Consertar exige uma decisão do usuário sobre a mensagem, que pode ser reaproveitar a de "Falha ao pedir…" ou criar outra. Também cabe registrar na spec, se for o caso, que a omissão silenciosa é intencional. O implementador não tem como resolver isso sozinho.

## Sugestões (não bloqueiam)

- **O `isSignedIn()` é lido dentro do `switchMap` e não reage à sessão** (`trip-detail-page.ts`, condição do `vehicle`). A consulta só se refaz quando o `trip` muda. Hoje isso não causa problema, porque entrar e sair da conta navegam para fora da tela. Mas se a sessão um dia mudar com a tela aberta, placa e cor ficam à mostra para quem saiu. Combinar `toObservable(this.trip)` com um observable do usuário da sessão deixaria a regra independente da navegação.
- **O `confirmedVehicle` só confere a hora da saída e não o `status` da viagem.** A RN28 diz "até a viagem ser encerrada ou cancelada". Pela tela isso não vaza, porque viagem cancelada cai em `unavailable`, o `trip()` fica `null` e não há consulta. Mas o método do Service, chamado por outra tela, devolveria a placa de uma viagem `cancelled` com reserva ainda `confirmed`. Recusar `status !== 'scheduled'` no próprio Service fecha isso na camada de dados, que é o lugar certo. Isso é mais da revisão de conformidade, e fica registrado aqui para ela.
- **Os testes da página dependem da URL exata da consulta do Service**, incluindo a ordem dos parâmetros: `reservations?tripId=…&passengerId=…&status=confirmed`, em `confirmedVehicleUrl()`. Os testes da página passam a quebrar a cada ajuste interno do `RideService`. O padrão já existia neste arquivo, porque a página usa o Service real com `HttpTestingController`, então fica só como sugestão. A alternativa é uma versão falsa do `RideService` nos testes de tela.
- **O `openLoadedTrip`, que é compartilhado com os testes do "Solicitar carona", ganhou um `if` que depende da sessão** para responder à nova consulta. Isso funciona, mas cada teste do botão agora depende da Tarefa 9. Um nome ou comentário que deixe explícito "responde vazio à consulta de placa e cor" ajuda quem for mexer depois. O comentário atual já cobre isso em parte.

## Observações fora do escopo deste diff

- O glossário (§5.1) dá à `Reservation` os campos `id, rideRequestId, confirmedAt, status, attendanceConfirmedAt, participated`, e diz que "a viagem e o passageiro da reserva são obtidos pela solicitação de origem". O `RideService` já consultava `/reservations?tripId=…` antes desta tarefa, e agora também por `passengerId`, ou seja, com `tripId` e `passengerId` repetidos dentro da reserva. Este diff só reaproveita esse formato. Se essa repetição foi decidida, falta registrá-la no §5.1. Senão, vira uma Issue de manutenção para alinhar o `db.json` e o glossário antes da E3 (#22).

Arquivos citados:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.html`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/shared/pipes/license-plate.pipe.ts`
