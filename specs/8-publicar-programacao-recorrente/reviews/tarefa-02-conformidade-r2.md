# Parecer de Conformidade — Tarefa 2 (rodada 2)

**Veredito:** APROVADO

Testes: rodei `cd apps/web && npx ng test --watch=false`. Passaram 18 arquivos e 208 testes.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Decisões 1 e 2 (aceitas, "Tirar a regra"): saem a checagem `hasOccurrenceAfter`, o erro `noFutureOccurrence` e a mensagem "Nenhuma viagem cai depois de agora" (spec:69-71) | atendido | `trip-form-page.ts:231-247` (`departureRules` só verifica `startDateInPast` na programação); `:482-487` (`departureError` só trata `departureInPast` da avulsa). Busquei `NO_FUTURE`, `noFutureOccurrence` e `hasOccurrenceAfter` em `apps/web/src` e não há mais nenhuma ocorrência |
| Segundo ajuste: "Se o horário de hoje já passou, a programação começa na semana seguinte, sem erro" | atendido | teste em `trip-form-page.spec.ts:597`, com horário único e com horário por dia: nenhum erro, "Publicar" habilitado e "Válido até 11/09/2030" |
| CA6: "Escolha pelo menos um dia da semana." | atendido | teste em `spec.ts:523` |
| CA6: "Informe o horário de saída." / "Informe o horário de <dia>." | atendido | testes em `spec.ts:539` e `:551` |
| CA6: "A programação precisa começar hoje ou depois.", com hoje aceito | atendido | `trip-form-page.ts:245`; teste em `spec.ts:580` |
| `plan.md` alinhado à spec ajustada | atendido | `specs/8-publicar-programacao-recorrente/plan.md:7-8` e `:27` |
| CA10: a viagem avulsa continua com `departureInPast` | atendido | `trip-form-page.ts:238-244`; a suíte da US05 continua passando |
| Desvio novo no diff | nenhum | — |

## Apontamentos

