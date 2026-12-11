# Parecer de Código — Tarefa 2

**Veredito:** APROVADO

Verificação: os 27 testes de `features/vehicles` passam (2 arquivos). `npm run lint` não aponta nenhum problema.

## Apontamentos (bloqueiam)
Nenhum. O diff segue o `architecture.md`:
- A tela só fala com o servidor por meio do `VehicleService.updateVehicle` (§2.1).
- Usa `input()`/`computed()`/`inject()` e controle de fluxo `@if`/`@else if` (§2).
- O parâmetro `:vehicleId` chega por input binding da rota (§4).
- A rota filha é lazy e fica sob o guard de `/vehicles`.
- A falha aparece na tela, com `SERVER_UNAVAILABLE_MESSAGE` como mensagem padrão; nenhum erro é engolido.
- Os dois `effect()` fazem só efeitos colaterais: preencher o formulário e redirecionar. Não substituem estado derivado.

## Sugestões (não bloqueiam)
- **Bloco de erro repetido**: `vehicles-page.ts:97-101` repete o bloco de erro de `onSaveVehicle` (123-127) e de `onRemoveVehicle` (144-148). Um helper privado `toErrorMessage(err)` resolveria. O padrão já existia; o diff só acrescenta a terceira cópia.
- **Classe de outro componente**: `vehicles-page.html` envolve os botões da lista com `class="vehicle-form-actions"`, que é uma classe do `VehicleForm`. Qualquer mudança no CSS do formulário passa a afetar a lista. Melhor uma classe própria, como `vehicle-item-actions`.
- **Botão "Editar" sempre ligado**: o botão (`vehicles-page.html`, `.vehicle-edit-button`) não fica desligado enquanto `removingVehicleId()` ou `isSubmitting()` estão ativos, ao contrário do "Remover".
- **Botão sem nome acessível**: "Editar" e "Remover" não têm `aria-label` com a placa. Em listas com vários veículos, o leitor de tela anuncia botões iguais.
- **Edição pode ser sobrescrita**: o `effect` de `vehicle-form.ts:119-130` reaplica `setValue` sempre que a referência de `vehicle()` muda. Se a lista do Service for recarregada durante a edição, o que a pessoa digitou se perde. Hoje isso não acontece, mas convém registrar.
- **Tipo do evento**: o formulário em edição emite `CreateVehicleInput` com a placa, e a página descarta esse campo (`vehicles-page.ts:88-91`). Funciona, mas o contrato do evento é mais largo do que o uso.

## Observações fora do escopo deste diff
- `docs/architecture.md`: falta a rota `/vehicles/:vehicleId/edit` e o `updateVehicle` no §6, e a rota no mapa do §4. Isso deve entrar na tarefa de documentação da história, se ela existir no plano; senão, vale uma Issue de manutenção.

Arquivos revisados (todos em `/home/user/bora-la-utfpr/apps/web/src/app/features/vehicles/`):
- `vehicles-page.ts`, `vehicles-page.html`, `vehicles-page.spec.ts`
- `vehicles.routes.ts`
- `vehicle-form/vehicle-form.ts`, `vehicle-form/vehicle-form.html`, `vehicle-form/vehicle-form.spec.ts`
