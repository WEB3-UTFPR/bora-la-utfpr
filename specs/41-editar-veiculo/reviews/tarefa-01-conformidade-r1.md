# Parecer de Conformidade — Tarefa 1

**Veredito:** APROVADO

O suite de `vehicle.service.spec.ts` passa inteiro: 23 de 23 testes. O diff mexe só nos 3 arquivos previstos pela tarefa.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 (gravação): o update vai para `vehicles` só com `color` e `passenger_capacity`, filtrado por `id`, e o veículo é trocado na lista sem recarregar | atendido | `apps/web/src/app/core/vehicles/vehicle.service.ts:213-241`. Teste: `vehicle.service.spec.ts:452-474`, que confere os valores e o filtro exatos e que a lista vira `[saved, vehicleB]` |
| CA4: erro do banco, requisição rejeitada (rede) ou resposta sem linha (bloqueio do RLS ou sessão expirada) devolvem `NETWORK_ERROR` e a lista não muda | atendido | `vehicle.service.ts:227-239`. Testes: `vehicle.service.spec.ts:476-525`, que cobrem `fail`, `respond(null)` e `reject` |
| Abandono "Sessão expirou" (a gravação cai no CA4) | atendido | o mesmo caminho da linha vazia ou do erro, testado acima |
| `UpdateVehicleInput` no model | atendido | `apps/web/src/app/core/vehicles/vehicle.model.ts:15-18` |
| CA2 e CA3, e a parte de UI do CA1 | fora desta tarefa | — |

O `trim()` na cor não infla o escopo, porque o cadastro já faz o mesmo (`vehicle.service.ts:197`).

## Apontamentos

