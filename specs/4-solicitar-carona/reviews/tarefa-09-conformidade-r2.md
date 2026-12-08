# Parecer de Conformidade — Tarefa 9 (Issue #4, rodada 2)

**Veredito:** APROVADO

O que foi revisado: o diff no índice (`git diff --cached HEAD -- apps`). Ele tem 5 arquivos: `core/rides/ride.service.ts`, `ride.service.spec.ts`, `features/trips/trip-detail/trip-detail-page.ts`, `.html` e `.spec.ts`. São exatamente os arquivos que o plano prevê para a Tarefa 9. Nada fora disso foi alterado.

O que foi verificado:
- Testes da tarefa (`ride.service.spec.ts` + `trip-detail-page.spec.ts`): 2 arquivos, 173 testes, todos passando. Na rodada 1 eram 170. Os 3 novos são o da placa no padrão antigo, o do aviso de falha e o do "Tentar novamente".
- Suíte inteira: 38 arquivos, 757 testes, todos passando. Na rodada 1 eram 754, e nenhum teste antigo quebrou.
- `npx ng lint`: "All files pass linting."

## Apontamentos aceitos na rodada 1 (conforme `tarefa-09-decisoes-r1.md`)

| # | Apontamento aceito | Situação | Evidência |
| --- | --- | --- | --- |
| A | Placa exibida sem o `LicensePlatePipe` | corrigido | `trip-detail-page.html:36` agora mostra `{{ vehicle.licensePlate \| licensePlate }}`. O `LicensePlatePipe` entrou no `imports` do componente (`trip-detail-page.ts`). Um teste novo, `trip-detail-page.spec.ts:793`, usa a placa antiga `ABC1234` e espera ver `ABC-1234`. Esse teste falharia sem o pipe. |
| B | O campo `plate` diverge do glossário (`licensePlate`) | corrigido | `ConfirmedVehicle { licensePlate; color }` em `ride.service.ts:50-52`. O mapeamento agora é `({ licensePlate, color }) => ({ licensePlate, color })`, em `ride.service.ts:552`. O teste do serviço espera `{ licensePlate: 'XYZ9K88', color: 'Branco' }` (`ride.service.spec.ts:1565`). Nenhum consumidor de produção ainda usa `.plate`. |
| C (B do parecer de código) | A falha ao buscar placa e cor era engolida sem aviso | corrigido conforme a correção combinada | Quando o erro é `RIDE_FAILED`, a tela vai para o estado `failed`. Com isso aparecem um `role="alert"` com `RIDE_FAILED_MESSAGE` ("Não foi possível concluir agora. Verifique sua conexão e tente de novo.") e o botão "Tentar novamente" (`trip-detail-page.html:45-50`). Esse botão chama `onRetryVehicle()` (`trip-detail-page.ts:207`), que refaz só a consulta de placa e cor. Um defeito interno continua indo para o `ErrorHandler`, sem a mensagem de conexão. Testes: `trip-detail-page.spec.ts:807` (a viagem e o "Solicitar carona" continuam na tela, com o aviso), `:821` (a nova tentativa não relê a viagem pública e mostra placa e cor depois que dá certo; o aviso some) e `:843` (defeito interno sem aviso). |

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA10: o passageiro com reserva confirmada vê a placa completa e a cor no detalhe da viagem | atendido | `trip-detail-page.html:33-42`, `ride.service.ts` (`confirmedVehicle`); testes do bloco "plate and color for the confirmed passenger" em `trip-detail-page.spec.ts`, inclusive com a viagem lotada |
| CA10: só antes da saída ("Placa e cor valem até a saída") | atendido | `ride.service.ts` (`hasDeparted`); `ride.service.spec.ts` testa a hora exata da saída e depois dela, sem ler o veículo |
| CA10: o visitante não vê | atendido | não há consulta sem sessão (`trip-detail-page.ts`, condição do `vehicleState`); o teste do visitante usa `expectNone` |
| CA10: o motorista de outra viagem não vê | atendido | teste "should not show plate or color to the driver of another trip" |
| CA10: o passageiro com pedido pendente não vê | atendido | teste da página para o pedido pendente; teste do serviço que, sem reserva confirmada, não lê nem a viagem nem o veículo |
| Plano: placa completa "com `LicensePlatePipe`" | atendido | `trip-detail-page.html:36`; `trip-detail-page.spec.ts:793` |
| Glossário `docs/architecture.md` §5.1: `Vehicle.licensePlate`, `color` | atendido | `ride.service.ts:50-52`, `:552` |
| Mensagem de falha da spec, com "Tentar novamente" (correção combinada na triagem do C) | atendido | `trip-detail-page.html:45-50`, `trip-detail-page.ts:154`; testes `:807` e `:821` |
| RN28/plano: a `PublicTrip` continua sem veículo; placa e cor saem de um método próprio do `RideService` | atendido | `TripService` e `PublicTrip` não foram tocados; `confirmedVehicle` devolve só `{ licensePlate, color }` |
| O motorista não consulta na própria viagem | atendido | `!trip.isOwnTrip` na condição; o helper `openLoadedTrip` só espera a consulta quando a pessoa não é o motorista |
| Só erro HTTP vira `RIDE_FAILED`; defeito interno vai ao `ErrorHandler` | atendido | `ride.service.spec.ts` (falha em cada uma das três leituras e chamada sem sessão); `trip-detail-page.spec.ts:843` |
| `// TODO #22` no código substituto | atendido | JSDoc de `confirmedVehicle` em `ride.service.ts` |
| Sem regressão no "Solicitar carona" (CA1, CA9, CA11, CA12) | atendido | o helper `openLoadedTrip` foi refatorado para responder à consulta nova, e os testes do bloco "Solicitar carona" continuam passando; a suíte inteira está verde |

## Escopo

Não há escopo inflado. O aviso com "Tentar novamente" sobre placa e cor não está no texto da spec. Ele foi decidido pelo usuário na triagem da rodada 1 (`tarefa-09-decisoes-r1.md`, item C) e usa a mensagem de falha que já está na tabela "Mensagens exibidas".

## Apontamentos

(nenhum)

---

Arquivos revisados:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.html`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.spec.ts`
- `/home/user/bora-la-utfpr/specs/4-solicitar-carona/reviews/tarefa-09-decisoes-r1.md`
