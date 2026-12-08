# Parecer de Conformidade — Tarefa 9

**Veredito:** APONTAMENTOS

Escopo revisado: diff no índice (`git diff --cached HEAD -- apps`), 5 arquivos: `core/rides/ride.service.ts`, `ride.service.spec.ts`, `features/trips/trip-detail/trip-detail-page.ts`, `.html`, `.spec.ts`. São exatamente os arquivos previstos no plano para a Tarefa 9. Nenhum arquivo fora do previsto foi alterado.

Execução:
- Testes da tarefa (`ride.service.spec.ts` + `trip-detail-page.spec.ts`): 2 arquivos, 170 testes, todos passaram.
- Suíte inteira: 38 arquivos, 754 testes, todos passaram.
- `npx ng lint`: "All files pass linting."

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA10: o passageiro com reserva confirmada vê a placa completa e a cor no detalhe | atendido | `trip-detail-page.html:33-42`, `trip-detail-page.ts:113-129`, `ride.service.ts:530-557`; testes `trip-detail-page.spec.ts:737` e `:749` (também com a viagem lotada) |
| CA10: só antes da saída ("Placa e cor valem até a saída") | atendido | `ride.service.ts` (`hasDeparted`, que usa `<=`); teste `ride.service.spec.ts:1581` (na hora da saída e depois dela, sem ler o veículo) |
| CA10: o visitante não vê | atendido | `trip-detail-page.ts:116` (não faz a consulta sem sessão); teste `trip-detail-page.spec.ts:762` |
| CA10: o motorista de outra viagem não vê | atendido | teste `trip-detail-page.spec.ts:770` |
| CA10: o passageiro com pedido pendente não vê | atendido | teste `trip-detail-page.spec.ts:781`; teste `ride.service.spec.ts:1570` (sem reserva confirmada, a viagem e o veículo nem são lidos) |
| Plano/RN28: a `PublicTrip` continua sem veículo; placa e cor vêm de um método próprio do `RideService` | atendido | `ride.service.ts:530` (`confirmedVehicle`); `TripService`/`PublicTrip` não foram alterados |
| Plano: o motorista não consulta na própria viagem | atendido | `trip-detail-page.ts:116` (`!trip.isOwnTrip`); o helper `openLoadedTrip` (`trip-detail-page.spec.ts`) só espera a consulta quando a pessoa não é o motorista |
| Plano: só erro HTTP vira `RIDE_FAILED`; defeito interno vai ao `ErrorHandler` | atendido | `ride.service.ts:555`; testes `ride.service.spec.ts:1595` e `:1620`; `trip-detail-page.ts:119-123`; teste `trip-detail-page.spec.ts:793` |
| `// TODO #22` no código substituto | atendido | `ride.service.ts`, JSDoc de `confirmedVehicle` |
| Plano (Decisões técnicas, "Telas e rotas"): "placa completa (com `LicensePlatePipe`)" | não atendido | `trip-detail-page.html:36` |
| Glossário do `docs/architecture.md`: `Vehicle.licensePlate` | não atendido | `ride.service.ts:50-52`, `:552` |

## Apontamentos
A. **A placa é exibida sem o `LicensePlatePipe`, ao contrário do que o plano decidiu** — `apps/web/src/app/features/trips/trip-detail/trip-detail-page.html:36`
   Critério violado: plan.md, Decisões técnicas, "Telas e rotas": "`TripDetailPage` (`/trips/:tripId`): botão 'Solicitar carona' e, para o passageiro com reserva confirmada, placa completa (com `LicensePlatePipe`) e cor."
   Evidência: o template renderiza `{{ vehicle.plate }}` direto, e o `LicensePlatePipe` não está no `imports` do componente (`trip-detail-page.ts:59`). Uma placa no padrão antigo (ex.: `ABC1234`) aparece aqui como `ABC1234`, mas em `/vehicles` e em `/trips/new` aparece como `ABC-1234`. Os testes não pegam a diferença porque só usam placa Mercosul (`XYZ9K88`), que o pipe não altera. Pelo texto da spec ("placa completa"), o valor bruto atende ao CA10. O desvio é em relação à decisão técnica aprovada no plano. Cabe ao usuário decidir na triagem.

B. **Termo divergente do glossário: o campo exposto se chama `plate`, e não `licensePlate`** — `apps/web/src/app/core/rides/ride.service.ts:50-52` e `:552`
   Critério violado: `docs/architecture.md`, 5.1 Glossário Técnico: "Veículo | `Vehicle` | `id`, `userId`, `licensePlate`, `color`, `passengerCapacity`".
   Evidência: a interface exportada `ConfirmedVehicle { plate: string; color: string }` renomeia o atributo do glossário no mapeamento `({ licensePlate, color }) => ({ plate: licensePlate, color })`. Os testes fixam esse nome (`ride.service.spec.ts:1558`: `toEqual({ plate: 'XYZ9K88', color: 'Branco' })`). `color` segue o glossário; só `plate` diverge.

Não há outros apontamentos. O comportamento do CA10 está implementado e provado nos dois níveis (serviço e tela), inclusive os três perfis que não podem ver a placa e o limite da saída. Não há escopo inflado.
