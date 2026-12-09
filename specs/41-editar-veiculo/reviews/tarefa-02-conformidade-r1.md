# Parecer de Conformidade — Tarefa 2

**Veredito:** APONTAMENTOS

Testes: 27 de 27 passam (2 arquivos em `features/vehicles`).

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 (tela): "Editar" abre o formulário, o salvar chama `updateVehicle` (só cor e capacidade, filtro por `id`), volta para `/vehicles` e a lista mostra a mudança | atendido | `vehicles-page.html` (botão e formulário de edição), `vehicles-page.ts` `onUpdateVehicle`, `vehicles.routes.ts` `:vehicleId/edit`. Testes em `vehicles-page.spec.ts`: "navigate to the edit route", "save with updateVehicle..." |
| CA2: com cor vazia ou capacidade inválida, o formulário diz o que corrigir e o botão de salvar fica desligado | atendido | `vehicle-form.spec.ts` (edit mode CA2: cor vazia e 2.5), `vehicles-page.spec.ts` (capacidade 0) |
| CA3: a placa aparece, mas desabilitada | atendido | `vehicle-form.ts` (o effect chama `licensePlate.disable()`). Testado nos dois specs |
| CA4 (mensagem): a falha mostra a mensagem de conexão, o veículo continua como estava e a tela não navega | atendido | `vehicles-page.ts` `onUpdateVehicle` com `error` e `SERVER_UNAVAILABLE_MESSAGE`. Teste "connection failure message" |
| Abandono, cancelar a edição: nada é gravado | atendido, sem teste | `vehicle-form.ts:213-222`: `onCancel` navega para `/vehicles` sem gravar. Nenhum teste prova isso no modo edição |

## Apontamentos
1. **Comportamento que a spec não pede: redirecionar para `/vehicles` quando o `vehicleId` não está na lista carregada.** Está em `apps/web/src/app/features/vehicles/vehicles-page.ts`, no effect do construtor, e tem teste próprio em `vehicles-page.spec.ts` ("should return to /vehicles when the vehicle is not in the loaded list").
   Critério violado: nenhum critério de aceite nem caso de abandono da spec descreve o que fazer com um id desconhecido na rota. A regra do revisor trata escopo inflado como falha de conformidade.
   Evidência: o effect chama `navigateByUrl('/vehicles')` quando `vehicleId && !isLoading() && editingVehicle() === null`. É um efeito pequeno e defensável como consequência da rota nova, mas a triagem é sua: aceitar o comportamento e registrar na spec, ou removê-lo.

2. **O caso de abandono "cancelar a edição" não tem teste.** O código está em `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts:213-222`, e o teste faltaria em `vehicles-page.spec.ts`.
   Critério violado: "Fechar a aba ou cancelar a edição: nada é gravado; a lista continua igual." (spec, seção "Abandono no meio")
   Evidência: o comportamento existe, porque `onCancel` navega para `/vehicles` sem chamar `updateVehicle`. Mas nenhum teste do modo edição clica em "Cancelar" e confirma que não houve update e que a lista ficou igual.
