# Parecer de Conformidade — Tarefa 1
**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA3 — Serviço consulta e disponibiliza exclusivamente os veículos pertencentes ao usuário ativo, derivando elegibilidade para oferta de viagem | atendido | `apps/web/src/app/core/vehicles/vehicle.service.ts:47-83`, `apps/web/src/app/core/vehicles/vehicle.service.spec.ts:25-60`, `apps/web/src/app/features/vehicles/vehicles-page.html:38-50`, `apps/web/src/app/features/vehicles/vehicles-page.spec.ts:41-74` |
| CA4 — Exibição de orientação de estado vazio e ausência de elegibilidade como motorista quando o usuário não possui nenhum veículo cadastrado | atendido | `apps/web/src/app/core/vehicles/vehicle.service.ts:79-80`, `apps/web/src/app/core/vehicles/vehicle.service.spec.ts:62-72`, `apps/web/src/app/features/vehicles/vehicles-page.html:29-37`, `apps/web/src/app/features/vehicles/vehicles-page.spec.ts:22-39`, `apps/web/src/app/app.spec.ts:30-61` |
| Formatação de placas (padrão antigo `AAA1234` → `AAA-1234` e Mercosul `AAA1A23` → `AAA1A23`) por Pipe na listagem (suporte da Tarefa 1 ao CA1/CA3) | atendido | `apps/web/src/app/shared/pipes/license-plate.pipe.ts:1-24`, `apps/web/src/app/shared/pipes/license-plate.pipe.spec.ts:1-27`, `apps/web/src/app/features/vehicles/vehicles-page.html:42` |
| Glossário técnico (`Vehicle`: `id`, `userId`, `licensePlate`, `color`, `passengerCapacity`; `Trip`: `id`, `driverId`, `vehicleId`, `departureAt`, `status`) e premissas (`// TODO #22`, `// TODO #6`, `// TODO #8`, `db.json` na raiz) | atendido | `apps/web/src/app/core/vehicles/vehicle.model.ts:1-35`, `apps/web/src/app/core/vehicles/vehicle.service.ts:19,70-71`, `db.json:1-37` |
| CA1, CA2, CA5, CA6, CA7, CA8, CA9 (fluxos de validação do formulário, criação e remoção) | fora desta tarefa | Cobertos pelas Tarefas 2, 3 e 4 do `plan.md` |

## Apontamentos

