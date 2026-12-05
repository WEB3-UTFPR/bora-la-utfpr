# Parecer de Conformidade — Tarefa 2 (rodada 2)

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Decisão r1 #1 (aceita): o endereço do servidor deve ficar em um único lugar, não repetido no `TripService` e no `VehicleService` | atendido | `apps/web/src/app/core/api/api-base-url.ts:4-8` (`InjectionToken` com `providedIn: 'root'` e `factory: () => 'http://localhost:3000'`); `apps/web/src/app/core/trips/trip.service.ts:102` e `apps/web/src/app/core/vehicles/vehicle.service.ts:37` passam a usar `inject(API_BASE_URL)` |
| CA1: busca por local, sentido e data lista as viagens disponíveis com origem, destino, horário e vagas | atendido (sem regressão) | Os testes de busca em `apps/web/src/app/core/trips/trip.service.spec.ts` (por volta das linhas 76-254) e em `apps/web/src/app/features/trips/trips-page.spec.ts` estão iguais e passam |
| CA5 (na busca): viagem lotada, cancelada ou com saída já passada não aparece | atendido (sem regressão) | Os testes de filtro em `trip.service.spec.ts` estão iguais e passam |

Verificações:
- Procurei `localhost:3000` em `apps/web/src`. No código de produção, o endereço aparece uma única vez, em `core/api/api-base-url.ts:7`. As outras ocorrências estão só em arquivos `*.spec.ts`, como URL esperada nas asserções. Isso não repete configuração e está fora do que a decisão pediu.
- Testes novos: `api-base-url.spec.ts` confere o valor padrão do token. Os dois blocos "API address", em `trip.service.spec.ts:355-371` e `vehicle.service.spec.ts:321-338`, trocam o token para `https://api.example.test` e confirmam que os dois Services usam o endereço configurado. Isso prova que nenhum deles guarda mais o endereço dentro do próprio código.
- O diff tem 6 arquivos e 61 linhas novas. Não mexe em comportamento visível nem acrescenta nada que a spec não pediu. O `// TODO #22` continua lá, agora junto do token.
- Rodei `npx ng test --watch=false`: 13 arquivos de teste e 103 testes, todos passaram. O teste instável conhecido de `trip-route-map.spec.ts` não falhou nesta execução.

## Apontamentos

