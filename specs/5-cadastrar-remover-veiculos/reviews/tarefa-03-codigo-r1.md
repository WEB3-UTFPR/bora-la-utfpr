# Parecer de Código — Tarefa 3

**Veredito:** APROVADO

## Apontamentos (bloqueiam)
- Nenhum.

## Sugestões (não bloqueiam)
- **Centralizar a função utilitária de normalização de placa:** `apps/web/src/app/core/vehicles/vehicle.service.ts` introduz `normalizeLicensePlate(plate: string)`, que possui a mesma regra (`replace(/[\s-]/g, '').toUpperCase()`) de `normalizeLicensePlateInput` em `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts` e da normalização interna de `apps/web/src/app/shared/pipes/license-plate.pipe.ts`. Como `features/` e `shared/` podem importar de `core/`, o formulário poderia importar diretamente `normalizeLicensePlate` de `core/vehicles/vehicle.service.ts` (ou `vehicle.model.ts`) para evitar manter duas funções idênticas.

## Observações fora do escopo deste diff
- `apiBaseUrl = 'http://localhost:3000'` pré-existente em `apps/web/src/app/core/vehicles/vehicle.service.ts` permanece candidato a centralização em configuração de ambiente (`environment`) ou InjectionToken quando houver a transição para o Supabase na Entrega 3.

