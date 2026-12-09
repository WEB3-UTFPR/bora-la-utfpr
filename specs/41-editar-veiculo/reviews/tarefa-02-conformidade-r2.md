# Parecer de Conformidade — Tarefa 2 (rodada 2)

**Veredito:** APROVADO

Testes: os 28 testes passam, em 2 arquivos (`vehicles-page.spec.ts` e `vehicle-form.spec.ts`), com `npx ng test --watch=false --include='src/app/features/vehicles/**/*.spec.ts'`. Na rodada 1 eram 27. O teste a mais é o do cancelar a edição.

Escopo da rodada 2: o diff staged contra 19fa901 traz o mesmo código de produção descrito no parecer r1. A única mudança é o teste novo de cancelar. Não vi comportamento novo fora da spec. Uma limitação: o diff staged acumula as duas rodadas, então não existe um diff só da r2. A conclusão vem de comparar com o parecer r1 e de o total de testes ter subido de 27 para 28.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 (tela): "Editar" abre o formulário. Salvar grava com update (só `color` e `passenger_capacity`, filtro por `id`), volta para `/vehicles` e a lista mostra a mudança sem recarregar | atendido | `vehicles-page.html` (botão `.vehicle-edit-button` e formulário de edição), `vehicles-page.ts` (`onEditVehicle`, `onUpdateVehicle`), `vehicles.routes.ts` (`:vehicleId/edit`). Testes: "should navigate to the edit route…" e "should save with updateVehicle, return to /vehicles and show the updated list (CA1)" em `vehicles-page.spec.ts`. O teste "should emit the edited color and capacity…" está em `vehicle-form.spec.ts` |
| CA2: com cor vazia ou capacidade inválida, o formulário diz o que corrigir e o botão de salvar fica desligado | atendido | `vehicle-form.spec.ts` (edit mode CA2: cor vazia e 2.5) e `vehicles-page.spec.ts` (capacidade 0) |
| CA3: a placa aparece, mas não pode ser alterada | atendido | `vehicle-form.ts`: o effect do construtor faz `setValue` e `licensePlate.disable()`. Testado nos dois specs |
| CA4 (mensagem): a falha mostra a mensagem de conexão do cadastro, o veículo continua como estava e a tela não navega | atendido | `vehicles-page.ts` `onUpdateVehicle` (handler `error` com `SERVER_UNAVAILABLE_MESSAGE`). Teste "should show the connection failure message and keep the vehicle as it was (CA4)" |
| Abandono, "cancelar a edição: nada é gravado; a lista continua igual" (apontamento 2 da r1, aceito) | atendido, agora com teste | `apps/web/src/app/features/vehicles/vehicles-page.spec.ts`, teste "should not save anything, return to /vehicles and keep the list as it was when cancelling the edit (abandono)". O teste altera cor e capacidade e clica em "Cancelar". Depois confere quatro coisas: `updateVehicle` não foi chamado, `database.expectNone('vehicles')` não registra nenhuma operação no banco, houve navegação para `/vehicles` e a lista continua com "Prata" e "4 passageiros". As asserções provam o critério. Um update indevido faria o teste falhar tanto pelo spy quanto pelo banco falso |
| Abandono, "fechar a aba" | atendido por construção | Nada é gravado sem o submit. Não precisa de teste específico |
| Abandono, sessão expirada (RLS recusa e cai no CA4) | atendido | A resposta vazia ou o erro vira `NETWORK_ERROR` no service (Tarefa 1). A tela mostra a mensagem do CA4 |

## Apontamentos

Nenhum.

Observação, que não é apontamento: o redirecionamento para `/vehicles` quando o `vehicleId` não está na lista continua no código. Ele está no effect do construtor em `apps/web/src/app/features/vehicles/vehicles-page.ts` e tem o teste "should return to /vehicles when the vehicle is not in the loaded list". O usuário recusou esse apontamento na r1 (`specs/41-editar-veiculo/reviews/tarefa-02-decisoes-r1.md`), então ele não volta como apontamento.

Arquivos relevantes:
- /home/user/bora-la-utfpr/specs/41-editar-veiculo/spec.md
- /home/user/bora-la-utfpr/specs/41-editar-veiculo/plan.md
- /home/user/bora-la-utfpr/specs/41-editar-veiculo/reviews/tarefa-02-conformidade-r1.md
- /home/user/bora-la-utfpr/specs/41-editar-veiculo/reviews/tarefa-02-decisoes-r1.md
- /home/user/bora-la-utfpr/apps/web/src/app/features/vehicles/vehicles-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/vehicles/vehicles-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.spec.ts

Nenhum arquivo foi alterado nesta revisão.
