# Plano — Issue #41

## Decisões técnicas

- `VehicleService.updateVehicle(id, { color, passengerCapacity })`: `from('vehicles').update({ color, passenger_capacity }).eq('id', id).select().single()` pelo `SUPABASE_CLIENT`; atualiza o signal da lista com a linha devolvida. Resposta vazia (RLS) ou erro → `NETWORK_ERROR`, sem mexer na lista.
- Tela: a rota `/vehicles/:vehicleId/edit` abre o mesmo `VehicleForm` em modo edição, com a placa desabilitada e os valores atuais. Botão "Editar" em cada veículo da lista.
- Sem mudança no banco: a política de UPDATE da dona já existe (#36).

## Tarefas

- [x] **Tarefa 1 — Editar no VehicleService**
  - Cobre: CA1 (gravação), CA4
  - Teste primeiro: `vehicle.service.spec.ts`: `updateVehicle` envia só `color` e `passenger_capacity` com filtro por `id` e troca o veículo na lista; erro ou resposta vazia devolve `NETWORK_ERROR` e a lista não muda.
  - Arquivos previstos: `core/vehicles/vehicle.service.ts` (+ spec), `core/vehicles/vehicle.model.ts`

- [x] **Tarefa 2 — Botão "Editar" e formulário em modo edição**
  - Cobre: CA1 (tela), CA2, CA3, CA4 (mensagem)
  - Teste primeiro: `vehicles-page.spec.ts` e `vehicle-form.spec.ts`: "Editar" abre o formulário com os valores atuais e a placa desabilitada; salvar chama `updateVehicle` e volta para `/vehicles` com a lista atualizada; capacidade inválida desliga o botão; falha mostra a mensagem de conexão.
  - Arquivos previstos: `features/vehicles/vehicles-page.*`, `features/vehicles/vehicle-form/*`, `features/vehicles/vehicles.routes.ts`

## Critérios sem tarefa

-
