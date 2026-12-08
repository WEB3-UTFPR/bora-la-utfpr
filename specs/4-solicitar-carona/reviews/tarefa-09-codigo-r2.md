# Parecer de Código: Tarefa 9 (Issue #4, rodada 2)

**Veredito:** APROVADO

Escopo: `git diff --cached HEAD -- apps`, os mesmos 5 arquivos da rodada 1: `core/rides/ride.service.ts` e `.spec.ts`, e `features/trips/trip-detail/trip-detail-page.ts`, `.html` e `.spec.ts`. Comparei com `docs/architecture.md` e com as decisões de `specs/4-solicitar-carona/reviews/tarefa-09-decisoes-r1.md`.

Execução:
- Suíte inteira (`npx ng test --watch=false`): 38 arquivos e 757 testes, todos passando. Na rodada 1 eram 754. Os 3 testes novos cobrem a placa no padrão antigo, a mensagem de falha e o "Tentar novamente".
- `npx ng lint`: "All files pass linting."

## Conferência dos apontamentos aceitos na rodada 1

**A. Placa sem o `LicensePlatePipe`: corrigido.**
- `trip-detail-page.html:36` agora mostra `{{ vehicle.licensePlate | licensePlate }}`.
- O pipe entrou nos `imports` do componente (`trip-detail-page.ts:67`).
- O teste novo "should show an old-pattern plate formatted like the rest of the app" usa `ABC1234` e espera `ABC-1234`. É o caso que faltava na rodada 1.

**B. Campo `plate` diferente do glossário: corrigido.**
- `ConfirmedVehicle` agora é `{ licensePlate; color }` (`ride.service.ts`), igual ao `Vehicle` do §5.1.
- O mapeamento virou `({ licensePlate, color }) => ({ licensePlate, color })`, que continua descartando `id`, `userId` e `passengerCapacity`.
- Não sobrou nenhuma referência a `.plate` fora dos testes.

**C. Falha da consulta engolida sem aviso: corrigido como foi combinado na triagem.**
- O `catchError` não devolve mais `null` em silêncio. Ele produz um `VehicleState` com três estados: `none`, `loaded` e `failed`. É o mesmo padrão de união com `status` que o `TripDetailState` já usa no arquivo.
- Erro normalizado (`isRideServiceError`) vira `failed`. A tela mostra então `RIDE_FAILED_MESSAGE`, que é o texto que o usuário escolheu, com "Tentar novamente" (`trip-detail-page.html:45-50`). Isso atende o §2.1: "mostra a mensagem e permite nova tentativa quando aplicável".
- Defeito interno vai para o `ErrorHandler` e não aparece mensagem de conexão. O teste "should send an internal defect to the ErrorHandler…" prova isso. Esse é o mesmo critério do `toRideMessage`, que já existia.
- O "Tentar novamente" refaz só esta consulta, por um `vehicleReload` próprio, no mesmo formato `combineLatest` + `switchMap` do `reload` da viagem. A viagem pública não é lida de novo, e o teste prova isso com `expectNone`. O mesmo teste também prova que a mensagem some e que placa e cor aparecem depois.
- O estado continua em signals (`toSignal`/`computed`), e o template usa `@if`. Não há `HttpClient` no componente.

## O que as correções podem ter quebrado

Não encontrei regressão.
- A ordem restritiva das leituras no `confirmedVehicle` não mudou: primeiro a reserva, depois a viagem e a saída, e só então o veículo.
- O visitante e o motorista da própria viagem continuam sem consultar.
- A mensagem de falha só aparece dentro do `@if (trip(); as trip)`. Por isso ela nunca aparece junto com o "Tentar novamente" da viagem inteira, e não há dois botões iguais na tela.
- O `PublicTrip` e o `TripService` não foram tocados.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

- **A classe `trip-detail-vehicle-alert` não tem regra de estilo.** O bloco de falha da viagem usa `.trip-detail-alert`, que em `styles.css:314` é um flex em coluna com `gap`. O novo bloco usa uma classe que não existe na folha de estilos, então a mensagem e o botão ficam sem o espaçamento dos outros alertas da tela. O `styles.css` está fora dos arquivos previstos para esta tarefa. Há duas saídas: incluir a classe nova no seletor existente, ou usar também `trip-detail-alert` no elemento. Nesse caso o seletor do teste precisa continuar exclusivo.
- **Não há estado de "carregando" na nova tentativa.** O `loadTrip` usa `startWith({ status: 'loading' })`, mas a consulta de placa e cor não tem um equivalente. Depois do clique em "Tentar novamente", a mensagem de falha e o botão continuam visíveis até a resposta chegar. O `switchMap` impede requisições paralelas, então o efeito é só visual: a pessoa não percebe que algo aconteceu e pode clicar de novo. Um `startWith({ status: 'none' })` dentro do ramo que consulta resolveria isso.
- **As sugestões da rodada 1 que não foram promovidas continuam valendo.** São elas: `isSignedIn()` lido dentro do `switchMap`, `status` da viagem não conferido no Service, testes da página presos à URL exata do `RideService`, e o `if` de sessão no `openLoadedTrip`. Este diff não piorou nenhuma delas.

## Observações fora do escopo deste diff

- A observação da rodada 1 sobre o §5.1 continua de pé e é candidata a Issue de manutenção. O glossário diz que a `Reservation` não guarda `tripId` nem `passengerId`, mas o `db.json` e o `RideService` consultam por esses campos.

Arquivos citados:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.html`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/styles.css`
