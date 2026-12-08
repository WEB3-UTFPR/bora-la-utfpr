# Plano — Issue #36

## Decisões técnicas

- Tabela `public.vehicles` no Supabase: `id uuid default gen_random_uuid()`, `owner_id uuid not null default auth.uid() references auth.users`, `user_id text not null` (id do perfil no json-server), `license_plate text`, `color text`, `passenger_capacity int check (> 0)`, `created_at`. RLS ligada: SELECT para `authenticated`; INSERT, UPDATE e DELETE só com `owner_id = auth.uid()`. Nenhuma permissão para `anon`. O SQL fica versionado em `supabase/migrations/`.
- `VehicleService` mantém o mesmo contrato público (signals e métodos). Por dentro troca `HttpClient` por `SUPABASE_CLIENT` (`from('vehicles')`), convertendo `snake_case` ↔ `camelCase`. Limite de três e placa repetida continuam conferidos antes de gravar. A checagem de viagem futura continua em `/trips` no json-server (premissa da spec).
- `RideService`: a leitura de placa e cor do passageiro confirmado passa a ser `from('vehicles').select('license_plate,color').eq('id', …)`.
- Página 404: componente `features/not-found/not-found-page` na rota `**` e na rota nomeada `not-found`.
- Resolver funcional `tripResolver` em `trips/:tripId`: busca a viagem com `getPublicTrip`; se a viagem não existe, devolve `RedirectCommand` para a 404; em falha de rede, devolve `null` e a tela mantém o aviso de erro com "Tentar de novo" que já existe.
- Aviso offline: `ConnectivityService` com um signal `isOnline` alimentado pelos eventos `online`/`offline` da janela; o aviso fica no `app-shell`.
- Testes nunca falam com a internet: usam o dublê `provideFakeSupabase` da #22. A prova real de RLS é um script (`scripts/verificar-rls-veiculos.mjs`) rodado contra o projeto.

## Tarefas

- [x] **Tarefa 1 — Tabela `vehicles` com RLS e a prova entre contas**
  - Cobre: CA2, CA3 (e destrava CA1 e CA4)
  - Teste primeiro: o script `scripts/verificar-rls-veiculos.mjs` cria duas contas de teste, a conta A cadastra um veículo, e o script confere que a conta B não altera nem exclui esse veículo e que um visitante sem login não lê nenhum. Ele falha antes da migração e passa depois.
  - Arquivos previstos: `supabase/migrations/<data>_vehicles.sql`, `scripts/verificar-rls-veiculos.mjs`

- [x] **Tarefa 2 — VehicleService no Supabase**
  - Cobre: CA1, CA5
  - Teste primeiro: `vehicle.service.spec.ts` com o dublê do Supabase: lista os veículos da pessoa, cadastra gravando no Supabase, bloqueia o quarto e a placa repetida sem chamar o Supabase, exclui quando não há viagem futura, e devolve `NETWORK_ERROR` quando o Supabase falha.
  - Arquivos previstos: `core/vehicles/vehicle.service.ts` (+ spec), specs das telas que usam veículos, se precisarem do dublê
  - Ampliada em 08/12 (decisão do Gabriel): corrigir o script da Tarefa 1, que falhou na máquina dele antes de verificar o RLS. O Supabase recusou o domínio inventado do e-mail de teste, então o script passa a usar um domínio real, sem envio, porque a confirmação está desligada. No Windows, o `process.exit` forçado derrubava o Node, então o script passa a usar `process.exitCode`. Arquivo: `scripts/verificar-rls-veiculos.mjs`.

- [x] **Tarefa 3 — Placa e cor do passageiro confirmado vindas do Supabase**
  - Cobre: CA4
  - Teste primeiro: `ride.service.spec.ts`: passageiro confirmado recebe placa e cor lidas do dublê do Supabase; sem reserva confirmada, o Supabase nem é chamado.
  - Arquivos previstos: `core/rides/ride.service.ts` (+ spec)

- [x] **Tarefa 4 — Página "Página não encontrada"**
  - Cobre: CA7 (endereço inexistente)
  - Teste primeiro: navegar para `/nao-existe` mostra "Página não encontrada" e um link para o início.
  - Arquivos previstos: `features/not-found/*`, `app.routes.ts`

- [x] **Tarefa 5 — Resolver do detalhe da viagem**
  - Cobre: CA6, CA7 (viagem inexistente)
  - Teste primeiro: `trip.resolver.spec.ts`: viagem existente é entregue à tela; viagem inexistente redireciona para a 404; falha de rede devolve `null`. E o detalhe usa a viagem resolvida sem buscar de novo.
  - Arquivos previstos: `features/trips/trip-detail/trip.resolver.ts` (+ spec), `features/trips/trips.routes.ts`, `features/trips/trip-detail/trip-detail-page.ts`
  - Ampliada em 08/12 (decisão do Gabriel): só a viagem que **não existe** (404 do json-server) vai para a 404. A cancelada, a lotada e a que já saiu continuam com "Esta carona não está mais disponível" (US07 CA5). Para isso, `getPublicTrip` ganha um código de erro próprio para viagem inexistente. Arquivos: `core/trips/trip.model.ts`, `core/trips/trip.service.ts` (+ spec).

- [ ] **Tarefa 6 — Aviso de sem conexão**
  - Cobre: CA8
  - Teste primeiro: disparar o evento `offline` mostra "Você está sem conexão"; disparar `online` esconde o aviso.
  - Arquivos previstos: `core/connectivity/connectivity.service.ts` (+ spec), `shared/layout/app-shell/*`

## Critérios sem tarefa

-
