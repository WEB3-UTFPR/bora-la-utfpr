-- Issue #36 — veículos no Supabase, protegidos por RLS (CA2, CA3).
-- Leitura: qualquer pessoa conectada (o passageiro confirmado vê placa e cor, CA4).
-- Escrita: só a dona (owner_id = auth.uid()). Visitante (anon): nenhuma permissão.
-- user_id guarda o id do perfil no json-server, para as viagens continuarem apontando para o dono.

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  user_id text not null,
  license_plate text not null,
  color text not null,
  passenger_capacity int not null check (passenger_capacity > 0),
  created_at timestamptz not null default now()
);

alter table public.vehicles enable row level security;

revoke all on table public.vehicles from anon;
grant select, insert, update, delete on table public.vehicles to authenticated;

create policy "vehicles_select_authenticated" on public.vehicles
  for select to authenticated
  using (true);

create policy "vehicles_insert_owner" on public.vehicles
  for insert to authenticated
  with check (owner_id = auth.uid());

create policy "vehicles_update_owner" on public.vehicles
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "vehicles_delete_owner" on public.vehicles
  for delete to authenticated
  using (owner_id = auth.uid());
