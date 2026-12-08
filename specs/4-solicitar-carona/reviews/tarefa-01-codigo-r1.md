# Parecer de Código: Tarefa 1 (Pedir carona no serviço)

**Veredito:** APROVADO

Conferi o diff `git diff 438d6759` inteiro, com 4 arquivos:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.model.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.spec.ts`
- `/home/user/bora-la-utfpr/db.json`

Rodei os comandos do despacho. `npx ng test --watch=false` passou: 37 arquivos e 569 testes. `npx ng lint` terminou com "All files pass linting".

## Apontamentos (bloqueiam)
Nenhum.

O que conferi contra o `docs/architecture.md`:
- **Camadas (§2.1):** o acesso HTTP fica só no `RideService`, em `core/`, e as dependências entram por `inject()`.
- **URL do servidor:** vem de `API_BASE_URL`. Não há URL nem segredo escrito no código.
- **Erros (§2.1):** saem no formato `{ code, message }`, com mensagens em português. Só `HttpErrorResponse` vira `RIDE_FAILED`. Defeito interno (sem sessão ou sem permissão) segue sem disfarce, como o `AuthService`, o `TripService` e o `AddressService` já fazem. Nenhuma falha é engolida.
- **Migração para o Supabase:** os `// TODO #22` estão no modelo e no serviço, como pede a spec.
- **Nomes (§5.1):** seguem o glossário, em inglês (`RideRequest`, `passengerId`, `requestedAt`, `decidedAt`).
- **Relógio:** o `RIDE_CLOCK` é permitido pelo próprio plano ("`AUTH_CLOCK` ou um equivalente em `core/rides/`"). Não conta como abstração para um caso só.
- **Testes:** passam pelo contrato público (`requestRide`) e pelos pedidos HTTP. Não espiam membros privados.

## Sugestões (não bloqueiam)
- **Tipo de status repetido:** em `ride.service.ts:26`, o `TripRecord` local escreve de novo `'scheduled' | 'active' | 'completed' | 'cancelled'`. Esse tipo já existe como `TripStatus` em `core/vehicles/vehicle.model.ts:15`, e o `TripRecord` do `trip.service.ts:73` também o repete. Com esta, são três cópias. Importar `TripStatus` evita que um status novo seja esquecido em uma delas.
- **Mensagem para viagem em andamento ou concluída:** em `ride.service.ts:50-55`, qualquer status diferente de `scheduled` devolve `TRIP_CANCELLED`, com "Esta viagem foi cancelada.", inclusive `active` e `completed`. Como o status é conferido antes da hora de saída, quem abrir uma viagem já concluída lê "cancelada", e não "Encerrado: a viagem já saiu.". O comentário mostra que foi de propósito. Mesmo assim, vale o revisor de conformidade confirmar na spec. Inverter a ordem das conferências, ou mapear `active`/`completed` para `TRIP_DEPARTED`, deixaria a mensagem fiel ao que aconteceu.
- **Pedido `accepted` sem reserva:** em `ride.service.ts:30`, `ACTIVE_STATUSES` não inclui `accepted`. A trava contra duplicidade nesse caso depende de a reserva existir. Se a Tarefa 2 gravar o `accepted` antes da reserva e a reserva falhar, o json-server não tem transação, e um pedido novo na mesma viagem passaria. Vale checar a ordem das gravações quando a Tarefa 2 for implementada, ou incluir `accepted` aqui.
- **Itens declarados antes do uso:** `RideRequestSituation` e o código `TRIP_FULL`, em `ride.model.ts`, ainda não são usados nesta tarefa. Eles estão no plano, então não é indireção sem ganho. Só fica o registro de que o uso deles será revisado nas próximas tarefas.
- **Teste preso à ordem da query string:** em `ride.service.spec.ts:54-60`, a URL comparada fixa a ordem `tripId=...&passengerId=...`. Se o serviço passar a montar a query com `HttpParams`, ou trocar a ordem, os testes quebram sem mudança de comportamento. Comparar com `expectOne(req => req.url === ... && req.params...)` deixaria o teste preso só ao contrato.

## Observações fora do escopo deste diff
- **Glossário diferente do modelo:** o §5.1 do `architecture.md` define `Reservation` só com `rideRequestId` e diz que "a viagem e o passageiro da reserva são obtidos pela solicitação de origem". O modelo novo repete `tripId` e `passengerId` na reserva. Essa decisão é do plano aprovado, não um erro do implementador. Ainda assim, o §5.1, o §6 (linha da US08 e coleções `rideRequests`/`reservations`) e as contas de demonstração (`passageiro@`) precisam ser atualizados no fecho da história, para o documento não ficar desatualizado.
- **Senha da conta nova não verificada:** não conferi se o `passwordHash` da conta `passageiro@demo.boralautfpr.com.br` corresponde a `demo1234` com o sal informado. Meu Bash está restrito a diff e testes, e nenhum teste cobre isso. Vale entrar com essa conta de forma manual antes do PR.
- **Duplicação anterior a este diff:** o `TripRecord`/status em `trip.service.ts` e o `TripStatus` em `vehicle.model.ts` já existiam repetidos antes deste diff. Pode virar uma Issue de manutenção para unificar o tipo de status da viagem em `core/trips/trip.model.ts`.
