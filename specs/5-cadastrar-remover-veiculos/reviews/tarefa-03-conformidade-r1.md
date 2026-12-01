# Parecer de Conformidade — Tarefa 3
**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| **CA1** — Salvar veículo válido com menos de 3 veículos cadastrados, normalizando placa em maiúsculas sem hífen via `POST /vehicles`, exibindo na lista formatado por Pipe (`LicensePlatePipe`) e habilitando a conta como motorista | atendido | `apps/web/src/app/core/vehicles/vehicle.service.ts:25-27,105-146`, `apps/web/src/app/features/vehicles/vehicles-page.ts:55-79`, `apps/web/src/app/features/vehicles/vehicles-page.html:20-27,48-59`, `apps/web/src/app/core/vehicles/vehicle.service.spec.ts:13-50`, `apps/web/src/app/features/vehicles/vehicles-page.spec.ts:329-378` |
| **CA2** — Impedir cadastro quando já existem 3 veículos ou quando a placa normalizada já está cadastrada para o usuário, sem executar `POST /vehicles`, exibindo `"Você já atingiu o limite máximo de 3 veículos cadastrados."` ou `"Esta placa já está cadastrada nos seus veículos."` | atendido | `apps/web/src/app/core/vehicles/vehicle.service.ts:19-21,106-125`, `apps/web/src/app/features/vehicles/vehicles-page.ts:73-77`, `apps/web/src/app/core/vehicles/vehicle.service.spec.ts:52-134`, `apps/web/src/app/features/vehicles/vehicles-page.spec.ts:380-476` |
| **CA9 (fluxo de cadastro)** — Desabilitar botão de envio durante a requisição para impedir cliques duplos e, em caso de falha de rede/servidor fora do ar, encerrar o carregamento, preservar todos os valores digitados no formulário e exibir `"Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente."` | atendido | `apps/web/src/app/core/vehicles/vehicle.service.ts:22-23,138-144`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts:92-93,125,183-185`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.html:4-8,61-66`, `apps/web/src/app/features/vehicles/vehicles-page.ts:55-79`, `apps/web/src/app/core/vehicles/vehicle.service.spec.ts:136-163`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.spec.ts:261-295`, `apps/web/src/app/features/vehicles/vehicles-page.spec.ts:478-525` |
| **CA3, CA4** — Consulta exclusiva do usuário ativo e estado vazio | fora desta tarefa (Tarefa 1) | — |
| **CA7, CA8** — Validação de campos do formulário e abandono antes do envio | fora desta tarefa (Tarefa 2) | — |
| **CA5, CA6, CA9 (fluxo de remoção)** — Remoção de veículo, bloqueio por viagem futura ativa e falha de rede na remoção | fora desta tarefa (Tarefa 4) | — |

## Apontamentos

