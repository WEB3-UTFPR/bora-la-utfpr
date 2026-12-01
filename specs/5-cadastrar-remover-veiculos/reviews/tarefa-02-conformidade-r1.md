# Parecer de Conformidade — Tarefa 2
**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA7 — Campos obrigatórios vazios ou apenas espaços exibem mensagens específicas (`"Informe a placa do veículo."`, `"Informe a cor do veículo."`, `"Informe a capacidade de passageiros."`) | atendido | `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts:17-128`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.spec.ts:24-56` |
| CA7 — Placa fora do padrão brasileiro antigo (`AAA1234`) ou Mercosul (`AAA1A23`) após normalização exibe `"Informe uma placa válida no padrão brasileiro ou Mercosul (ex.: ABC1D23)."` | atendido | `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts:26-44`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.spec.ts:58-89` |
| CA7 — Cor com menos de 3 caracteres úteis exibe `"A cor deve ter pelo menos 3 caracteres."` | atendido | `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts:46-57`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.spec.ts:91-105` |
| CA7 — Capacidade não inteira, menor que 1 ou maior que 6 passageiros exibe `"A capacidade deve ser um número inteiro entre 1 e 6 passageiros."` | atendido | `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts:59-76`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.spec.ts:107-132` |
| CA7 — Botão de envio permanece desabilitado enquanto o formulário for inválido e é habilitado quando os campos passam a ser válidos | atendido | `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts:119-125`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.html:64`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.spec.ts:134-161` |
| CA8 — Cancelar/abandonar o preenchimento antes de concluir o envio descarta os dados em memória, retorna para `/vehicles` e não dispara nenhuma requisição `POST` ao servidor | atendido | `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts:195-204`, `apps/web/src/app/features/vehicles/vehicles-page.ts:45-49`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.spec.ts:163-187` |
| CA1, CA2, CA3, CA4, CA5, CA6, CA9 | fora desta tarefa | Cobertos nas Tarefas 1, 3 e 4 do `plan.md` |

## Apontamentos

