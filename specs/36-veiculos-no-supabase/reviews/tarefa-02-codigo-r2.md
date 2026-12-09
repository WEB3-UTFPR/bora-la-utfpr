# Parecer de Código — Tarefa 2 (rodada 2)

**Veredito:** APROVADO

Para conferir, rodei o diff no índice contra `1f14df7`. `vehicle.service.spec.ts` e `vehicles-page.spec.ts` passaram (2 arquivos, 28 testes). `npm run lint` na raiz também passou ("All files pass linting"). O script de RLS não foi rodado.

## Apontamentos aceitos na rodada 1
1. **Dados pelo SDK, e não pelo `HttpClient` (resolvido no documento, por decisão do Gabriel):** atendido. Em `/home/user/bora-la-utfpr/docs/architecture.md`, o §2.1 ("Requisições e interceptors funcionais") agora diz que, na E3, os Services acessam tabelas e RPC pelo `SUPABASE_CLIENT` e convertem os erros ali. O `HttpClient` com o interceptor fica só para o json-server. O changelog tem uma nova linha, 1.11.0. O código bate com esse texto: o `VehicleService` converte os erros em `query()` e em cada `catchError`.
2. **Exclusão recusada pelo RLS aparecia como sucesso:** atendido. Em `/home/user/bora-la-utfpr/apps/web/src/app/core/vehicles/vehicle.service.ts:228-239`, o DELETE agora pede a linha apagada com `.select('id')`. Se não volta nenhuma linha, a exclusão vira `NETWORK_ERROR` antes do `tap`, e o veículo continua na lista. O caso tem teste próprio: `vehicle.service.spec.ts:399`, "deletes no row (RLS refusal)", que responde `[]` e confere que a exclusão não completa, que o erro é `NETWORK_ERROR` e que a lista fica como estava. Os testes que já respondiam ao DELETE, no service e em `vehicles-page.spec.ts:368`, agora respondem `[{ id }]`. Não sobrou nenhum que responda `null` esperando sucesso.

A correção não trouxe problema novo. O dublê (`supabase-client.stub.ts`) já registrava `columns` quando há `select()` depois de `delete()`, então não precisou mudar.

## Sugestões (não bloqueiam)
- Em `vehicle.service.ts:233-237`, o `throw NETWORK_ERROR` dentro do `map` passa logo em seguida pelo `catchError`, que devolve o mesmo valor. Funciona, só é redundante. Lançar um marcador neutro, ou deixar a conversão só no `catchError`, deixaria a intenção mais clara.
- As sugestões da rodada 1 que não foram triadas como apontamento continuam valendo:
  - todo erro vira `NETWORK_ERROR`, inclusive o `42501` e as violações de restrição;
  - o helper `row`/`answerVehicles` está duplicado em três arquivos de teste;
  - o `toHaveBeenCalledTimes(1)` em `from` é redundante;
  - o TODO da linha 77 está incompleto.

## Observações fora do escopo deste diff
- Nada novo. As observações da rodada 1 sobre a Tarefa 1 seguem em aberto.
