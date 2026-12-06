# Parecer de Conformidade — Tarefa 3

**Veredito:** APONTAMENTOS

A função nova (`core/trips/recurrence.ts`) cumpre a spec ajustada no HEAD dd17f3d em datas, horários, recorte de seis meses, descarte das ocorrências que já passaram e ids fixos. Rodei `cd apps/web && npx ng test --watch=false`: 17 arquivos e 204 testes passaram, incluindo os 13 de `recurrence.spec.ts`. Os dois apontamentos tratam do que o diff não fez. A própria tela, no HEAD, marca com `TODO #8` que essas trocas cabem à Tarefa 3, e nenhuma outra tarefa do plano as cobre.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1: uma viagem para cada dia marcado, da primeira ocorrência até seis meses depois dela | atendido | `apps/web/src/app/core/trips/recurrence.ts:39-61` (laço em :52, fim em :55, `sameDayMonthsLater` em :83-94); teste em `recurrence.spec.ts:20` (54 ocorrências, de 01/03 a 01/09/2027, só segunda e quarta) e `:36` (ordem cronológica) |
| CA1: seis meses contados quando o mês não tem o mesmo dia (31/08) | atendido | `recurrence.ts:83-94`; testes em `recurrence.spec.ts:107` e `:120` (28/02 e 29/02) |
| CA1: todas ligadas à mesma programação | atendido nesta parte (o `recurringScheduleId` gravado fica para a Tarefa 4) | ids prefixados por `scheduleId`, em `recurrence.ts:75` |
| CA2: cada ocorrência sai no horário do seu dia | atendido | `recurrence.ts:69` e `:78`; teste em `recurrence.spec.ts:53` |
| CA3: horário único em todos os dias marcados | atendido | `recurrence.ts:15-18` (o horário único vira o mesmo valor em `timesByDay`); teste em `recurrence.spec.ts:46` |
| "Ocorrências cujo horário já passou não são criadas" | atendido | `recurrence.ts:54`; teste em `recurrence.spec.ts:70` |
| Segundo ajuste: "Se o horário de hoje já passou, a programação começa na semana seguinte, sem erro" (na função) | atendido | `recurrence.ts:52` (procura por 8 dias); teste em `recurrence.spec.ts:88` (de 07/12/2026 para 14/12/2026, terminando em 14/06/2027) |
| CA8 (base): identificador fixo formado pela programação, pela data e pelo horário | atendido | `recurrence.ts:75`; testes em `recurrence.spec.ts:133` e `:141` |
| Segundo ajuste, na tela: "sem erro" | não atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:63`, `:162-184`, `:293`, `:528-529` |
| "Válido até <DD/MM/AAAA>" com a data da última ocorrência | não atendido | `trip-form-page.ts:141-155` e `:458-464` |

## Apontamentos
1. **A tela continua mostrando o erro "Nenhuma viagem cai depois de agora" e desabilita "Publicar", uma regra que o segundo ajuste retirou da spec** — `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:293` (também em :63, :162-184 e :528-529; teste em `trip-form-page.spec.ts:559`)
   Critério violado: spec.md:69-71, "sai a regra 'Nenhuma viagem cai depois de agora' [...] Se o horário de hoje já passou, a programação começa na semana seguinte, sem erro."
   Evidência: `departureRules` ainda chama `hasOccurrenceAfter`, que só olha os 7 primeiros dias, e devolve `{ noFutureOccurrence: true }`. Um exemplo: começa hoje, só um dia marcado (o de hoje) e o horário já passou. `buildOccurrences` leva a primeira viagem para a semana seguinte (`recurrence.spec.ts:88`), mas a tela mostra a mensagem retirada e bloqueia a publicação (`trip-form-page.spec.ts:559-581`, que segue passando). O comentário em `trip-form-page.ts:159-160` diz que "a Tarefa 3 a troca por `buildOccurrences`", e o diff não toca a tela. O plano também não foi atualizado: a Tarefa 2 (`plan.md:27`) e a decisão técnica (`plan.md:8`) ainda citam "nenhuma ocorrência no futuro". Fica para a triagem do usuário decidir se isso entra nesta tarefa ou se o plano ganha um ajuste.

2. **O "Válido até" da tela continua usando a aproximação provisória e não a última ocorrência. A função `lastOccurrenceDate`, criada para isso, não é usada em lugar nenhum** — `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:461`; `apps/web/src/app/core/trips/recurrence.ts:63-66`
   Critério violado: spec.md:29, "aparece o aviso 'Válido até <DD/MM/AAAA>' com a data da última ocorrência."
   Evidência: `approximateValidUntil` (`trip-form-page.ts:141-155`) soma 6 meses com `setMonth` à primeira data marcada. Isso diverge da última ocorrência real em três casos:
   - (a) só segunda, a partir de 01/03/2027: mostra 01/09/2027, uma quarta, quando a última ocorrência é 30/08/2027.
   - (b) primeira ocorrência em 31/08/2028: `setMonth` passa do fim do mês para 03/03/2029, quando o certo é 28/02/2029 (`recurrence.spec.ts:107`).
   - (c) horário de hoje já passou: ignora o deslocamento para a semana seguinte.

   O TODO em `trip-form-page.ts:138-139` atribui a troca à Tarefa 3. Sem essa ligação, `lastOccurrenceDate` entra no diff como código sem uso. Se a ligação for decidida para outra tarefa, essa função passa a ser escopo antecipado.
