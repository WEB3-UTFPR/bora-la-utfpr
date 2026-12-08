# Parecer de Código: Tarefa 5 (Issue #7, US11), rodada 1

**Veredito:** APROVADO

Comparei o diff com `a6900f94be56649fbc73e5833a29bb9842a9e2a4`. Ele altera dois arquivos, ainda não commitados:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.service.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.service.spec.ts`

Rodei as verificações:
- `npm run test:ci`: 41 arquivos e 848 testes passaram.
- `npm run lint`: "All files pass linting."
- `npx prettier --check` nos dois arquivos: sem divergência.

## Apontamentos (bloqueiam)

Nenhum.

Conferi o código contra o `docs/architecture.md` e as `.agents/rules/`:
- **Camada de dados (§2.1):** todo acesso passa pelo `HttpClient` dentro do Service em `core/rides/`, com `inject()`. A URL vem do token `API_BASE_URL`, sem endereço escrito no código, e não há segredo.
- **Respostas e erros (§2.1):**
  - Só erro HTTP vira `RIDE_FAILED`, por `catchError(toRideFailed)` em cada leitura e gravação.
  - Os erros de regra (`INVALID_REASON`, `ALREADY_CANCELLED`, `TRIP_DEPARTED`) saem tipados com `code` e `message`.
  - Viagem de outra pessoa é tratada como defeito (`throw new Error`, cancellation.service.ts:179-181), no mesmo padrão do `cancelRequest`. Nenhuma falha é engolida.
- **Operações sem transação (§2.1, §6 "Apoio da US06/US08"):**
  - A ordem das gravações segue as "Decisões técnicas" do plano: cancelamento, infração, reservas, pedidos e, por último, a viagem.
  - A nova tentativa reaproveita o cancelamento e a infração já gravados, e o `infractionCount` é recontado em vez de somado.
  - O `// TODO #22` aparece na documentação do método (cancellation.service.ts:164-166).
- **Glossário (§5.1):** `Cancellation` com alvo exclusivo, `tripId` preenchido e `rideRequestId` nulo; `Infraction` com `userId` e `cancellationId`. Bate com o contrato do plano.
- **Nenhuma abstração para um caso só:** o `carryOut` (cancellation.service.ts:216-240) é usado pelo `cancelRequest` e pelo `cancelTrip`. Ele junta os passos 1 a 3 que antes existiam só no `cancelRequest`, e os testes da Tarefa 2 continuam passando. O `cancelRequestStatus` virou `cancelRequestStatuses` para atender os dois métodos, também sem duplicar código.
- **Nenhuma regra duplicada:**
  - `hasDeparted`, `toRideFailed`, `TRIP_DEPARTED_MESSAGE` e `RIDE_CLOCK` vêm do `ride.service.ts`.
  - `isLateFor` e `hasValidReason` já existiam e foram reaproveitados.
  - `TRIP_ACTIVE_REQUEST_STATUSES` (cancellation.service.ts:37-41) não repete o `ACTIVE_STATUSES` de `ride.service.ts:63`. As listas são diferentes: a nova inclui `accepted`.
- **Testes:**
  - As URLs e a ordem esperadas nos testes fazem parte do contrato com o json-server e da ordem exigida pelo plano (CA10). Seguem o padrão `HttpTestingController` dos specs existentes, e não detalhes internos de implementação.
  - Cobrem todos os itens do "Teste primeiro" da tarefa: alvo = viagem; reservas e pedidos `pending`, `awaiting-confirmation` e `accepted`; a viagem por último; uma única infração com 3 passageiros; nenhuma infração sem reserva; outra pessoa tratada como defeito; viagem já cancelada ou já saída (`active`, `completed` e horário passado); nova tentativa sem duplicar.

## Sugestões (não bloqueiam)

- `cancellation.service.ts:24`: o novo campo `status: 'scheduled' | 'active' | 'completed' | 'cancelled'` repete à mão o tipo exportado `TripStatus` (`core/vehicles/vehicle.model.ts:15`). Se um status novo for criado, esta união não acompanha e o compilador não avisa. Usar `status: TripStatus` mantém uma única definição.
- `cancellation.service.ts:168-169`: o `void onlyToday;` só existe para o parâmetro não acusar "não usado" até a Tarefa 6. A assinatura está fixada no plano e o JSDoc explica (linha 162), então é aceitável. Vale confirmar que a Tarefa 6 remove esse `void`, para não sobrar código morto.
- `cancellation.service.spec.ts`, teste "should only finish what is missing when retrying…": a nova tentativa cobre o caso em que todas as reservas e pedidos já tinham sido gravados. Os PATCHes de reservas e de pedidos saem em paralelo (`forkJoin`) e podem falhar no meio. Falta um caso de nova tentativa depois de uma falha parcial em um desses passos, por exemplo 1 de 3 reservas ainda confirmada, provando que só o que falta é gravado. O código já relê a situação gravada, então isso é só reforço de cobertura.
- `cancellation.service.ts:260`: o filtro usa `TRIP_ACTIVE_REQUEST_STATUSES.join(',')`, enquanto o resto do repositório usa `idsFilter` (privado em `ride.service.ts:102`). Como os status são literais fixos, sem caracteres especiais, não há prejuízo. É só uma questão de uniformidade.

## Observações fora do escopo deste diff

Candidatas a Issue de manutenção:
- A mesma união de status de viagem está escrita à mão em `core/rides/ride.service.ts:40` e `core/trips/trip.service.ts:74`, em vez de importar `TripStatus`. Além disso, `TripStatus` está em `core/vehicles/vehicle.model.ts`, um lugar estranho para um tipo de viagem; o natural seria `core/trips/trip.model.ts`.
- `cancellation.service.ts:300`: a primeira linha do JSDoc do `recordInfraction` passa da largura usada no restante do arquivo. Isso veio da Tarefa 2; o Prettier não quebra comentários.
