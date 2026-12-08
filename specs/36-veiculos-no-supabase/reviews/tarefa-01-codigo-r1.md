# Parecer de Código — Tarefa 1

**Veredito:** APONTAMENTOS

O que analisei: o diff no índice contra `fcc15ca`, com três arquivos: `package.json`, `scripts/verificar-rls-veiculos.mjs` e `supabase/migrations/20261208220000_vehicles.sql`. `npx prettier --check scripts supabase package.json` passou. O script não foi executado, porque a rede está bloqueada.

## Apontamentos (bloqueiam)

1. **A política de leitura entrega placa e cor de todos os veículos a qualquer pessoa conectada** — `/home/user/bora-la-utfpr/supabase/migrations/20261208220000_vehicles.sql:21-23`
   ```sql
   create policy "vehicles_select_authenticated" on public.vehicles
     for select to authenticated
     using (true);
   ```
   Regra violada: `docs/architecture.md` §2.1, em "Dados públicos e privados". Placa e cor são dados privados, liberados "conforme a reserva e as permissões do PRD; a proteção ocorre no banco, não por ocultação na tela". O texto diz ainda que "permissões das tabelas devem impedir o acesso direto aos campos privados".
   Prejuízo concreto: qualquer conta recém-criada roda `from('vehicles').select('license_plate,color,user_id')` e recebe a placa e a cor de todos os motoristas. A partir desta migração, a RN28 (placa e cor só para o passageiro confirmado) volta a depender só do `RideService`, que é exatamente o que a arquitetura proíbe.
   Observação: o código segue a Decisão 1 da spec aprovada e o plano. O conflito, portanto, é entre a spec e o `architecture.md`. Quem decide é o usuário, por um destes caminhos:
   - restringir o SELECT à dona e ao passageiro confirmado (hoje inviável, porque as reservas estão no json-server);
   - registrar no `architecture.md` a exceção temporária, com uma Issue de manutenção.

## Sugestões (não bloqueiam)

- **Limite de três veículos e placa repetida não são conferidos no banco** (migração, linhas 6-14). O §2.1 (Reactive Forms) diz que "na E3, as regras também são verificadas no Supabase independentemente da interface". Pelo plano, essas regras ficam só no `VehicleService`. Com isso, pela API direta, uma conta cadastra mais de três veículos ou repete uma placa. Um índice `unique` na placa resolveria a segunda parte com baixo custo.
- **`user_id` é texto livre vindo do cliente** (migração, linha 9). A dona pode gravar um veículo com o `user_id` do perfil de outra pessoa, e esse veículo aparece na lista dela se a Tarefa 2 filtrar por `user_id`. Vale filtrar por `owner_id` na Tarefa 2, ou ao menos ter isso em mente.
- **O script cria duas contas em `auth.users` a cada execução e nunca as remove** (`scripts/verificar-rls-veiculos.mjs:30-41`). A chave publicável não consegue apagá-las, então as contas `rls-*@bora-la-teste.dev` se acumulam no projeto. Vale documentar isso no cabeçalho do script.
- **O script depende de o `signUp` devolver uma sessão** (linha 37). Isso só acontece com a confirmação de e-mail desligada no projeto, e vale registrar essa premissa no cabeçalho.
- **A leitura de `environment.ts` por regex** (linhas 8-13) depende da formatação de aspas simples desse arquivo. Se o arquivo mudar, o script cai no `createClient(undefined, ...)` com um erro pouco claro. Bastaria conferir `url`/`key` e falhar com uma mensagem explícita.
- **O script na raiz importa `@supabase/supabase-js`, que só está declarado em `apps/web/package.json`.** Hoje funciona pelo hoisting dos workspaces, mas a dependência fica implícita.

## Observações fora do escopo deste diff

- `apps/web/src/environments/environment.ts` (produção) e `environment.development.ts` apontam para o mesmo projeto Supabase (`lwzpfulqjrtpllrdmvos`). O §5.3 prevê projetos separados para desenvolvimento e produção. Por isso, este script e as migrações caem no único projeto que existe. É candidata a Issue de manutenção.
