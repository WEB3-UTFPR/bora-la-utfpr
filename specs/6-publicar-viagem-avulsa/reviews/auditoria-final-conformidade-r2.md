# Parecer de Conformidade — Auditoria final (ajuste TODO #6)

**Veredito:** APROVADO

O ajuste faz o que a decisão 1 pediu ("Usar canOfferTrips e tirar o TODO"). O CA9 continua atendido e os testes passam: 16 arquivos e 182 testes no `cd apps/web && npx ng test --watch=false`. Não alterei nenhum arquivo.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA9: sem veículo, `/trips/new` mostra "Cadastre um veículo antes de oferecer uma carona." com o link para `/vehicles/new` e não mostra o formulário | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.html:10-16` (`@else if (!canOfferTrips())` mostra a mensagem e o `<a routerLink="/vehicles/new">`; o `<form>` só aparece no `@else` da linha 17) |
| A tela usa a regra do serviço de veículos (spec: "vindos do mesmo serviço da tela 'Meus veículos'") | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:177` (`canOfferTrips = this.vehicleService.canOfferTrips`), o mesmo sinal que `apps/web/src/app/features/vehicles/vehicles-page.ts:33` usa |
| Os pontos de encontro só carregam quando a pessoa pode oferecer carona (com veículo) | atendido, comportamento igual ao de antes | `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:219` (`toObservable(this.canOfferTrips)`) |
| O `// TODO #6` foi removido | atendido | `apps/web/src/app/core/vehicles/vehicle.service.ts:90` (só ficou o `// TODO #8`, que é da US06 e não desta Issue) |
| Teste que prova o CA9 sem veículo | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts:108` usa o `VehicleService` real (o HTTP responde `[]`) e verifica a mensagem, o link `a[href="/vehicles/new"]` e `form` nulo. A pasta `features/trips` não tem stub do serviço, então o teste passa pelo `canOfferTrips` real |
| Teste do caminho com veículo (o formulário aparece) | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts:129` |
| A regra `canOfferTrips` é equivalente a ter veículo | atendido | `apps/web/src/app/core/vehicles/vehicle.service.ts:100` (`canOfferTrips = computed(() => this.hasVehicles())`), coberta em `vehicle.service.spec.ts:58,70,77,112` |
| CA1 a CA8 e CA10 | fora desta tarefa (o diff não toca nesses caminhos, e a suíte inteira continua verde) | — |

## Apontamentos

