# Parecer de Conformidade — Tarefa 1 (rodada 2)

**Veredito:** APROVADO

Testes: rodei `cd apps/web && npx ng test --watch=false`. Passaram 18 arquivos e 208 testes. No `trip-form-page.spec.ts`, o diff só mexe nos blocos da programação recorrente, e nenhum teste da US05 foi alterado.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Decisão 1 (aceita): o "Válido até <DD/MM/AAAA>" mostra a data da última ocorrência (spec:29), calculada por `buildOccurrences`/`lastOccurrenceDate` | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:413-428` (`lastOccurrenceDate` em `recurrence.ts:66`); testes em `trip-form-page.spec.ts:303` (04/09/2030 e 11/09/2030, as duas quartas) e `:350` (30/08/2027, segunda, e não 01/09/2027) |
| Decisão 2 (aceita): a opção do CA2 se chama "Horário diferente por dia" (spec:30, CA2) | atendido | `trip-form-page.html:194-206` (o interruptor `timePerDay` tem esse rótulo e começa desligado, `trip-form-page.ts:295`); testes em `trip-form-page.spec.ts:303` (rótulo, `checked` false) e `:382` (ligar mostra um horário por dia) |
| CA3 (parte de tela): por padrão, um horário único vale para todos os dias marcados | atendido | `trip-form-page.html:209`, `trip-form-page.ts:134-146`; testes em `spec.ts:303` e `:371` |
| CA2 (parte de tela): um horário para cada dia marcado | atendido | `trip-form-page.html:217-233`; testes em `spec.ts:371` e `:382` |
| "Viagem Avulsa" (padrão) / "Recorrente (Semestre)", "Começa em", dias de segunda a sábado | atendido (sem mudança desde r1) | `trip-form-page.html:159-180`; testes em `spec.ts:281` e `:303` |
| CA10: com "Viagem Avulsa", a tela funciona como na US05 | atendido | `trip-form-page.ts:238-244` (o caminho `once` continua igual); testes em `spec.ts:281` e `:414`; a suíte da US05 continua passando |
| Desvio novo no diff | nenhum | — |

Observação, sem apontamento: o aviso "Válido até" agora só aparece com o horário preenchido. Isso decorre da spec, porque sem horário não existe ocorrência e, portanto, não há "data da última ocorrência". O teste `spec.ts:325` cobre esse caso.

## Apontamentos

