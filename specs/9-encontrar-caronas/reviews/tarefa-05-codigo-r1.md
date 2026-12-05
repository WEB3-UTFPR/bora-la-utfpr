# Parecer de Código: Tarefa 5

**Veredito:** APROVADO

Base: `/home/user/bora-la-utfpr/docs/architecture.md`, o diff `git diff b65146174fe8834ad99b73649ed12502be916f52` completo (11 arquivos) e a suíte (`npx ng test --watch=false`), que passou inteira: 10 arquivos, 79 testes. Não alterei nenhum arquivo.

## Apontamentos (bloqueiam)
Nenhum.

Itens conferidos e conformes:
- **Camadas (§2.1):** o `TripDetailPage` só chega ao servidor pelo `TripService.getPublicTrip`, recebido por `inject()`. O formato bruto do json-server (`TripRecord`) não sai do service, e a tela só vê o `PublicTrip` e o `TripServiceError` normalizado.
- **Dados públicos (§2.1):** o `toPublicTrip` monta um objeto novo com os campos permitidos, e o teste do service prova que `vehicleId`, `licensePlate`, `color` e `driverId` não saem dele.
- **Roteamento (§4):** a rota `:tripId` é carregada sob demanda (`loadComponent`) dentro de `tripsRoutes`, e o `tripId` chega por `input.required()` via `withComponentInputBinding()`. O teste prova isso com `RouterTestingHarness`.
- **Padrões (§2):** componente standalone sem `standalone: true`; `@if`/`@else if`; estado em signals, com `toSignal`/`toObservable` na fronteira; estados derivados com `computed()`; formatação com os pipes `DatePipe` e `I18nPluralPipe`; PrimeNG para o alerta e o botão.
- **Erros:** o 404 vira `TRIP_UNAVAILABLE`, os outros erros HTTP viram `NETWORK_ERROR`, e erros que não são HTTP passam adiante sem ser engolidos. O `switchMap` descarta a consulta anterior quando o `tripId` muda ou quando a pessoa toca em "Tentar novamente".
- **Sem duplicar regra:** a regra de disponibilidade foi extraída para `isAvailable()` (`trip.service.ts`) e é usada tanto pela busca quanto pelo detalhe.
- **Sem URL de ambiente nova:** o diff usa o `apiBaseUrl` que já existia (a duplicação dele já está em triagem, por isso não repito).

## Sugestões (não bloqueiam)
- **Texto de vagas copiado.** O mapa `seatsLabel` (`'=1': '1 vaga disponível'`, `other: '# vagas disponíveis'`) foi copiado para `apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts:53` e já existe em `apps/web/src/app/features/trips/trips-page.ts:64`. É texto de apresentação, não regra de negócio, mas uma mudança de redação pode deixar a lista e o detalhe diferentes. Um pipe em `shared/pipes/`, como o `LicensePlatePipe`, resolveria.
- **Erro com tipo prometido mas não garantido.** Em `trip-detail-page.ts`, no `catchError` de `loadTrip`, o erro é tipado como `TripServiceError`, mas o próprio service avisa que erros que não são HTTP passam adiante sem tradução (`toTripDetailError`). Um exemplo é um `TypeError` ao montar o `PublicTrip` a partir de um registro malformado. Nesse caso a tela cai no estado `failed` e mostra `error.message` cru, em inglês ou vazio, o que contraria o §2.1 ("message em português; a interface não interpreta formatos específicos"). Como isso é improvável no MVP, deixo como sugestão: tratar o caso de reserva na tela ou garantir o contrato no service.
- **Mensagem de falha herdada da busca.** No detalhe, a falha usa `SEARCH_FAILED_MESSAGE` ("Não foi possível buscar as caronas agora..."). Se a spec não define essa mensagem para o detalhe, quem julga é a revisão de conformidade. Do ponto de vista de código, o nome da constante deixa de descrever onde ela é usada.
- **Verificação de constante fora de lugar.** Em `trip.service.spec.ts`, no teste do 404, o `expect(TRIP_UNAVAILABLE_MESSAGE).toBe(...)` está misturado com o comportamento testado. Ficaria mais claro em um teste próprio ou poderia ser removido, já que `UNAVAILABLE` já fixa a mensagem.

## Observações fora do escopo deste diff
- O §6 de `docs/architecture.md` (mapa de domínios e rotas) ainda não tem as linhas de `/trips` e `/trips/:tripId`, e continua dizendo que `/` redireciona para `/vehicles`. Isso precisa ser atualizado ao fechar a US07, provavelmente na tarefa de encerramento.
