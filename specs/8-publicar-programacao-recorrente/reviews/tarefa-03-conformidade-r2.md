# Parecer de Conformidade — Tarefa 3 (rodada 2)

**Veredito:** APROVADO

Testes: rodei `cd apps/web && npx ng test --watch=false`. Passaram 18 arquivos e 208 testes, entre eles o novo `local-date.spec.ts`.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Decisão 1 (aceita): a tela não mostra mais "Nenhuma viagem cai depois de agora" | atendido | ver o parecer da Tarefa 2; `trip-form-page.ts:231-247`; teste em `trip-form-page.spec.ts:597` |
| Decisão 2 (aceita): o "Válido até" usa a última ocorrência, e `lastOccurrenceDate` passa a ser usada | atendido | `trip-form-page.ts:48` e `:413-428`; testes em `spec.ts:303`, `:350` e `:597`. Os três casos citados na r1: (a) só segunda, 30/08/2027, em `spec.ts:350`; (b) 31/08, que vem de `sameDayMonthsLater` (`recurrence.ts:85-96`, já coberto em `recurrence.spec.ts`); (c) horário de hoje já passado, em `spec.ts:597` |
| Decisão 3 (aceita): uma só `toLocalDateKey`, num módulo neutro usado pelas duas partes | atendido | `apps/web/src/app/core/trips/local-date.ts:7`; importada em `recurrence.ts:6` e em `trip.service.ts:7`, que a reexporta em `:53`; teste em `local-date.spec.ts:11` (mesma referência) |
| Decisão 4 (aceita): RN11 com uma só implementação | atendido | `approximateValidUntil` e `hasOccurrenceAfter` foram removidas de `trip-form-page.ts`. A tela calcula a data pela função pura (`recurrence.ts:41-68`), e o tipo `Weekday` agora vem só de `recurrence.ts:9` |
| CA1, CA2, CA3 e CA8 (base), na função pura | atendido (sem mudança de comportamento desde r1) | `recurrence.ts:41-82`; `recurrence.spec.ts` continua passando |
| CA2/CA3, da tela para a função: horário único em todos os dias marcados, ou um horário por dia | atendido | `trip-form-page.ts:134-146` (`departureTimesByDay`); teste em `spec.ts:371` |
| Desvio novo no diff | nenhum | `departureTimesByDay` não acrescenta comportamento: ela só monta a entrada que `buildOccurrences` já espera (plano, `plan.md:8`) |

## Apontamentos

