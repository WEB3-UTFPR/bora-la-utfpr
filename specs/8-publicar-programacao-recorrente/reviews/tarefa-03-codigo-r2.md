# Parecer de Código: Tarefa 3 (rodada 2)

**Veredito:** APROVADO

Li o diff inteiro (`git diff --cached`, base ac6da73), o parecer de código r1 e `tarefa-03-decisoes-r1.md`. A régua foi `docs/architecture.md` e `.agents/rules/01-angular-strict-rules.md`. Não alterei nenhum arquivo.

Rodei `cd apps/web && npx ng test --watch=false`: **18 arquivos e 208 testes, todos passando** (eram 17 arquivos e 204 testes na r1; entraram `local-date.spec.ts` e os testes novos da página).

**Apontamentos aceitos na r1 e como foram corrigidos:**
1. **Tela mostra "Nenhuma viagem cai depois de agora" (conformidade, aceito): corrigido.** É a mesma remoção descrita no parecer da Tarefa 2: o validador, a mensagem e o `computed` saíram.
2. **"Válido até" sem a última ocorrência e `lastOccurrenceDate` sem uso (conformidade, aceito): corrigido.** O `validUntil` (`trip-form-page.ts:413-428`) consome `lastOccurrenceDate`, e o teste "should show in 'Válido até' the date of the last real occurrence (RN11)" prova isso pela tela, com relógio fixo.
3. **`toLocalDateKey` copiado (código, aceito: "módulo neutro"): corrigido como recomendado.**
   - A regra mora agora só em `apps/web/src/app/core/trips/local-date.ts`, que não depende de Angular.
   - `recurrence.ts` e `trip.service.ts` importam de lá, e a cópia em `recurrence.ts` foi removida.
   - O `trip.service.ts:53` reexporta a função, então `trip-search.store.ts`, `trips-page.ts` e `trip-form-page.ts` continuam funcionando sem mudança.
   - Não há ciclo de importação: `local-date.ts` não importa nada.
   - A busca da US07 (`trip.service.ts:198`) e as ocorrências usam a mesma função.
4. **RN11 com duas implementações (código, aceito): corrigido.** `approximateValidUntil` e `hasOccurrenceAfter` saíram da página, e a regra dos seis meses existe só em `recurrence.ts` (`sameDayMonthsLater`). Também saíram os dois `TODO #8` órfãos.

**Sugestões r1 também resolvidas:** o `Weekday` agora tem uma definição só, em `recurrence.ts`. A conversão do horário único para o mapa por dia, que ficou a cargo de quem chama, está em `departureTimesByDay` (`trip-form-page.ts:134`) e tem teste próprio para o CA2 e o CA3.

**Defeito novo:** nenhum encontrado.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

- **Teste de identidade da reexportação** (`local-date.spec.ts`, segundo `it`): `expect(toLocalDateKeyFromService).toBe(toLocalDateKey)` verifica um detalhe de organização do código, não um comportamento. Se uma manutenção futura apagar a reexportação e mudar os imports para `local-date.ts`, o teste quebra sem que nenhuma regra tenha mudado. A outra asserção do mesmo `it` (o dia da ocorrência bate com o `toLocalDateKey`) também não prova muito, porque usa a própria função para montar o valor esperado. Vale considerar migrar os três imports para `local-date.ts`, remover a reexportação e descartar esse `it`, ou aceitar o acoplamento sabendo que ele é intencional.
- **Reexportação no `trip.service.ts`:** aceitável como ponte. Os três consumidores podem passar a importar direto de `local-date.ts` quando forem tocados, deixando um caminho só.
- Seguem valendo as sugestões menores da r1 sobre `recurrence.ts`, que o diff não tocou e que não bloqueiam: a conversão `day.getDay() as Weekday` (linha 69), a condição de laço com duas fases (linha 52) e a falta de teste para `startDate` inválido. A sugestão sobre o nome `weeklyDepartureTimes` foi recusada na triagem e não entra.

## Observações fora do escopo deste diff

- O `publish()` ainda não usa `buildOccurrences` nem o `scheduleForm`. Isso é escopo da Tarefa 4.
- O `ng lint` não foi rodado. Fica a cargo do fluxo antes do PR.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/local-date.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/local-date.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/recurrence.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts
