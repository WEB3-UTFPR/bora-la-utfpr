# Parecer de Código — Tarefa 2
**Veredito:** APROVADO

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- Em `apps/web/src/app/features/vehicles/vehicles-page.ts:36-38`, a leitura de `this.router.url.endsWith('/new')` dentro do `computed` `isFormVisible` não é reativa por si só, embora os sinais `this.showForm()` (alimentado via `withComponentInputBinding()` e `data: { showForm: true }` na rota `/vehicles/new`) e `this.manualFormVisible()` já garantam a reatividade esperada. Remover o fallback `this.router.url.endsWith('/new')` tornaria a derivação 100% baseada em Signals.
- A expressão de normalização `value.replace(/[\s-]/g, '').toUpperCase()` em `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts:29` também aparece em `apps/web/src/app/shared/pipes/license-plate.pipe.ts:14`. Caso surjam novos pontos de manipulação de placa no domínio, pode-se avaliar centralizar a função utilitária.

## Observações fora do escopo deste diff
- Em `apps/web/src/app/core/vehicles/vehicle.service.ts:17` (introduzido na Tarefa 1), a URL base `http://localhost:3000` está fixa no Service. Candidata a Issue de manutenção futura para extração em token de ambiente/configuração quando ocorrer a preparação para a Entrega 3.

