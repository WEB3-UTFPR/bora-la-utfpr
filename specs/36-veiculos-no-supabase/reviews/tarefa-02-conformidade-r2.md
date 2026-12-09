# Parecer de Conformidade — Tarefa 2 (rodada 2)

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1: listar lê a tabela `vehicles` do Supabase, filtrada por `owner_id` | atendido | `apps/web/src/app/core/vehicles/vehicle.service.ts` (switchMap de `initialLoad`); spec :108-160 |
| CA1: cadastrar grava no Supabase com `user_id` e sem `owner_id` (Decisões 2 e 3) | atendido | `vehicle.service.ts` `createVehicle`; spec :182 |
| CA1: o quarto veículo e a placa repetida são bloqueados sem chamar o Supabase | atendido | spec :215, :237 (`expectNone`) |
| CA1: exclui só quando não há viagem futura (a consulta de viagens ainda vai a `/trips` no json-server, como diz a premissa) | atendido | `vehicle.service.ts` `removeVehicle`; spec :261-312 |
| CA1: as telas funcionam como antes | atendido | `features/vehicles/vehicles-page.spec.ts` passa |
| CA5: `NETWORK_ERROR` em listar, cadastrar e excluir, e o carregamento termina | atendido | `query()` + `catchError`; spec :315-450 |
| Ampliação de 08/12: domínio de e-mail real e `process.exitCode` no script | atendido | `scripts/verificar-rls-veiculos.mjs` (`EMAIL_DOMAIN`, `process.exitCode`) |

Rodei o comando de testes do despacho: 2 arquivos, 28 testes, todos passando. Não executei o script de RLS.

## Os 2 apontamentos aceitos na rodada 1 foram atendidos
1. **SDK do Supabase contra o §2.1:** a decisão foi registrar a regra no documento, sem mudar o código. O `docs/architecture.md` §2.1 agora diz que, na E3, os Services usam o `SUPABASE_CLIENT` para os dados do Supabase e convertem os erros, e que o `HttpClient` fica para o json-server. O changelog ganhou a linha 1.11.0.
2. **Exclusão barrada pelo RLS aparecia como sucesso:** o DELETE agora pede `.select('id')` e trata zero linhas como `NETWORK_ERROR`. O teste novo (`vehicle.service.spec.ts:399`) responde `[]` e verifica três coisas: a chamada não completa, o erro é `NETWORK_ERROR` e o veículo continua na lista. O teste de sucesso também confere `columns === 'id'`.

## Apontamentos
(nenhum)

## Observação
Uma recusa do RLS aparece para a pessoa como "falha de conexão", pelo mesmo `NETWORK_ERROR`. O caminho foi o proposto no parecer de código da rodada 1, e a spec não define outra mensagem, então não é um apontamento.
