# Parecer de Código: Tarefa 1 (rodada 2)

**Veredito:** APROVADO

Li o diff inteiro (`git diff --cached`, base ac6da73), o parecer de código r1 e `tarefa-01-decisoes-r1.md`. A régua foi `docs/architecture.md` e `.agents/rules/01-angular-strict-rules.md`. Não alterei nenhum arquivo.

Rodei `cd apps/web && npx ng test --watch=false`: **18 arquivos e 208 testes, todos passando.** Não rodei o `ng lint`, porque o despacho só autorizou diff e testes.

**Apontamentos aceitos na r1 e como foram corrigidos:**
1. **"Válido até" aproximado (conformidade, aceito): corrigido.**
   - `approximateValidUntil` foi removida da página.
   - O `validUntil` (`trip-form-page.ts:413-428`) agora usa `lastOccurrenceDate` de `core/trips/recurrence.ts`. O mapa de horários é montado por `departureTimesByDay` (`trip-form-page.ts:134`).
   - O import vai de feature para `core/`, o que o §3 permite.
   - O estouro do `setMonth(+6)` (sugestão 4 da r1) deixou de existir. Os testes agora esperam a última ocorrência real (04/09/2030, 11/09/2030 e 30/08/2027).
2. **Rótulo do CA2 (conformidade, aceito): corrigido.**
   - `sameTime` (padrão `true`) virou `timePerDay` (padrão `false`), com o rótulo "Horário diferente por dia".
   - A troca foi feita de forma consistente no `ScheduleFormGroup`, no `computed`, no `merge` do construtor, no `syncScheduleControls`, no template, na classe CSS (`styles.css`) e no `plan.md`.
   - Nenhuma referência a `sameTime` ou `same-time` sobrou no código de produção.
   - O `fieldset` perdeu o `legend` e passou a usar `aria-labelledby="trip-form-time-per-day-label"` (`trip-form-page.html:218`). Assim o grupo continua tendo nome acessível, sem repetir o texto.

**Sugestões r1 também resolvidas:** o `Weekday` saiu da página e agora mora em `core/trips/recurrence.ts` (sugestão 5). A página importa o tipo de lá, sem violar a camada.

**Defeito novo:** nenhum encontrado. A correção segue as regras:
- `computed()` com tipo explícito.
- Reactive Forms tipados.
- `@if` no template.
- CSS só no `styles.css`.
- Nenhum `any`, segredo ou URL.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

- **O `now` do `validUntil` não é reativo** (`trip-form-page.ts:425`). O `new Date()` é lido dentro de um `computed` que só recalcula com eventos dos formulários. Se a tela ficar aberta e passar o horário de hoje, o "Válido até" pode ficar defasado em uma semana até a próxima edição. O impacto é pequeno, e o valor que vale é o que a T4 gerar ao publicar. Fica o registro para a T4 calcular com um `now` novo na hora do envio.

## Observações fora do escopo deste diff

- `vehicle.service.ts:90` ainda tem o `// TODO #8` (anterior ao diff). Conferir na T4 ou T5.
- O `publish()` ainda ignora o `scheduleForm`. Isso é escopo da Tarefa 4, conforme o despacho.
- O `ng lint` não foi rodado. Fica a cargo do fluxo antes do PR.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/styles.css
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/plan.md
