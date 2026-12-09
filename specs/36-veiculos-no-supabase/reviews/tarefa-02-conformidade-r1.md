# Parecer de Conformidade — Tarefa 2

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1: listar lê da tabela `vehicles` do Supabase (filtro `owner_id` = usuário do Supabase) | atendido | `apps/web/src/app/core/vehicles/vehicle.service.ts` (switchMap de `initialLoad`, `.from('vehicles').select(...).eq('owner_id', ...)`); teste "listagem (CA1)" |
| CA1: cadastrar grava no Supabase (`user_id` = perfil do json-server, sem `owner_id`, conforme a Decisão 2 e a 3) | atendido | `vehicle.service.ts` `createVehicle` (`insert(payload).select().single()`); teste "should insert the normalized vehicle..." |
| CA1: o limite de três e a placa repetida bloqueiam sem chamar o Supabase | atendido | `vehicle.service.ts` `createVehicle`; testes "block the fourth" e "repeated license plate" (`expectNone` + `from` chamado uma vez, só na listagem) |
| CA1: excluir no Supabase só quando não há viagem futura (ainda consulta `/trips` no json-server, como diz a premissa) | atendido | `vehicle.service.ts` `removeVehicle`; testes "exclusão (CA1)" |
| CA1: as telas de veículos e de nova viagem funcionam como antes | atendido (os specs das telas foram migrados para o dublê e passam) | `features/vehicles/vehicles-page.spec.ts`, `features/trips/trip-form/trip-form-page.spec.ts`, `app.spec.ts` |
| CA5: `NETWORK_ERROR` quando o Supabase falha (campo `error` preenchido ou promessa rejeitada) em listar, cadastrar e excluir, e o carregamento termina | atendido | `vehicle.service.ts` `query()` + `catchError`; bloco "falha de conexão (CA5)" (8 testes) |
| Ampliação de 08/12: o script usa um domínio de e-mail real e `process.exitCode` | atendido | `scripts/verificar-rls-veiculos.mjs` (`EMAIL_DOMAIN`, `process.exitCode`) |

Testes executados: `vehicle.service.spec.ts`, `vehicles-page.spec.ts`, `trip-form-page.spec.ts` e `app.spec.ts`. São 4 arquivos e 112 testes, todos passando. O script de RLS não foi executado, conforme a instrução.

## Apontamentos

## Observações (sem apontamento)
- "Resposta que nunca chega" (seção Abandono): as chamadas de veículos ao Supabase não têm `timeout`. Já `auth.ts` usa `timeout` nas chamadas dele ao Supabase. A spec pede "as mesmas regras de erro de rede de hoje", e a versão HTTP anterior também não tinha timeout, então não há regressão. Fica registrado para a triagem caso o usuário entenda que o CA5 ("sem ficar carregando para sempre") exige isso.
- `removeVehicle` tira o veículo da lista quando o DELETE volta sem erro, mesmo que o RLS tenha filtrado e nenhuma linha tenha sido apagada. O impedimento de mexer no veículo de outra pessoa é do CA2, então isso fica fora desta tarefa, e pela tela a pessoa só exclui os próprios veículos.
