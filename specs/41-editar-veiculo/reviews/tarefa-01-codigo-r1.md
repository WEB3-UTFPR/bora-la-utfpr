# Parecer de Código — Tarefa 1

**Veredito:** APROVADO

O diff segue a mesma estrutura que `createVehicle` e `removeVehicle` já usam (§2.1 do `docs/architecture.md`). O Service é injetado por `inject()`, o acesso ao Supabase passa pelo helper `query`, o estado fica num signal (`loadedVehiclesState`) e todo erro vira `NETWORK_ERROR`. A lista só muda depois que a gravação dá certo, e nenhuma falha é engolida. O diff não tem segredo nem URL escrita no código. Os testes passaram (23/23 em `vehicle.service.spec.ts`) e `npm run lint` passou sem erros.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- O comentário em `/home/user/bora-la-utfpr/apps/web/src/app/core/vehicles/vehicle.service.ts:228` diz que o RLS barra o UPDATE "sem erro, só sem linha". Com `.single()`, porém, o supabase-js devolve erro (PGRST116) quando não volta nenhuma linha. O ramo `!updatedRow` só protege contra um caso que não acontece. O código está correto, só o comentário engana quem for ler depois.
- `color.trim()` e `Number(passengerCapacity)` aparecem duplicados entre `createVehicle` (linhas 197-198) e `updateVehicle` (linhas 215-216). São só duas linhas, então uma função para isso ainda não compensa. Se uma terceira operação gravar esses campos, vale extrair.

## Observações fora do escopo deste diff
- A tabela do §6 do `docs/architecture.md` (linha 422) ainda lista o `VehicleService` só com "lista, `createVehicle`, `removeVehicle`". Ela vai precisar de `updateVehicle` quando a história for fechada. Isso deve entrar numa tarefa posterior da #41, não nesta.
