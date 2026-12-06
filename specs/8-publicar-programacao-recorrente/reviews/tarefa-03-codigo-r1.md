# Parecer de Código: Tarefa 3

**Veredito:** APONTAMENTOS

Contexto verificado: li o diff inteiro com `git diff --cached` (base dd17f3d, dois arquivos novos: `apps/web/src/app/core/trips/recurrence.ts` e `recurrence.spec.ts`). A suíte passou: `cd apps/web && npx ng test --watch=false` deu 17 arquivos e 204 testes aprovados. Não alterei nenhum arquivo.

## Apontamentos (bloqueiam)

1. **Regra do dia local copiada (`toLocalDateKey`)**, em `apps/web/src/app/core/trips/recurrence.ts:96-105`
   Regra violada: "duplicação de regra que já existe em outro lugar do repo", do `revisor-codigo.md`. Também o §3 do `architecture.md`: `core/` concentra a lógica de dados que as features compartilham. A função original está em `core/trips/trip.service.ts:52` e já é importada por `trip-search.store.ts`, `trips-page.ts` e `trip-form-page.ts`.
   Prejuízo concreto: o `date` de cada ocorrência sai da cópia. A busca da US07 encontra as viagens pela original: `trip.service.ts:202` compara `toLocalDateKey(new Date(record.departureAt)) === search.date`. Na T5 essas duas pontas precisam concordar (CA4: a ocorrência publicada aparece na busca, e a tela vai para `/trips` com a data da primeira ocorrência). Se alguém corrigir uma das cópias (fuso, formato), a outra não muda e nenhum teste quebra. O sintoma seria "publiquei e não aparece na busca".
   Sobre a justificativa do implementador: os dois motivos são reais (não puxar Angular para `recurrence.ts`, não criar o ciclo `trip.service → recurrence → trip.service`), mas a cópia não é a única saída. Basta extrair a função para um módulo neutro, sem Angular, em `core/trips/` (por exemplo `local-date.ts`). `recurrence.ts` e `trip.service.ts` importam de lá, e o `trip.service.ts` reexporta a função para os imports atuais continuarem funcionando. Isso mexe em `trip.service.ts`, que não está na lista de arquivos da T3. Se a correção entra agora ou na T4 (que já toca esse arquivo), é decisão da sua triagem.

2. **RN11 com duas implementações que dão resultados diferentes**: `recurrence.ts:83-95` (`sameDayMonthsLater`) contra `features/trips/trip-form/trip-form-page.ts:141` (`approximateValidUntil`)
   Regra violada: "duplicação de regra que já existe em outro lugar do repo". O diff cria a versão correta dos seis meses sem aposentar a provisória. O próprio `TODO #8` em `trip-form-page.ts` (linhas acima de 141 e de 162) diz que "a Tarefa 3 a troca pela última ocorrência de `buildOccurrences`". O mesmo vale para `hasOccurrenceAfter`, que repete o laço da primeira semana.
   Prejuízo concreto: as duas regras divergem hoje. `approximateValidUntil` usa `setMonth(+6)`, que transborda: com primeira ocorrência em 31/08/2027 dá 02/03/2028. `buildOccurrences` corta em 29/02/2028, que é o comportamento coberto pelo teste novo. A tela mostra "Válido até" com uma data que não é a última ocorrência (spec, linha 29), e a T4 publicaria um conjunto que contradiz o aviso.
   A lista de arquivos da T3 no plano não inclui a página, mas a T4 inclui. Cabe à sua triagem decidir se o TODO é da T3 ou fica para a T4. Hoje ele está órfão, porque nenhuma tarefa do plano registra essa troca.

## Sugestões (não bloqueiam)

- **`Weekday` duplicado** (`recurrence.ts:7` e `trip-form-page.ts:117`): pela regra de dependências do §3 (feature importa `core/`, `core/` não importa feature), a definição deve ficar em `core/trips/recurrence.ts` e a página passa a importá-la. Deixo como sugestão, e não como apontamento, porque os dois são uniões de literais: se um deles mudar (incluir domingo, por exemplo), o compilador acusa quando a página montar o `timesByDay`. O risco de divergência silenciosa é baixo. Dá para resolver na T4, que já mexe na página.
- **Entrada sem `weekdays`, com os dias vindo das chaves de `timesByDay`**: aprovo a decisão. Fica uma única fonte, e o estado "dia marcado sem horário" não chega a ser representado. Dois cuidados. (a) A conversão do horário único (CA3) para o mapa por dia passa a ser responsabilidade de quem chama. Vale um teste na T4 que prove que a página monta o mapa com todos os dias marcados. (b) O glossário (§5.1) chama esse dado de `weeklyDepartureTimes` em `RecurringSchedule`. Usar o mesmo nome em `RecurrenceInput` evita uma tradução a mais na T4.
- `recurrence.ts:69`: `day.getDay() as Weekday` também converte o domingo (0) para `Weekday`. Funciona, porque a busca devolve `undefined`, mas a conversão afirma algo falso ao compilador. Sem a conversão, com `Partial<Record<number, string>>` na leitura, o código fica honesto.
- `recurrence.ts:52`: a condição do laço (`lastDay ? day <= lastDay : offset <= 7`) mistura duas fases (procurar a primeira ocorrência, depois gerar até o limite). Separar em dois passos deixa o "começa na semana seguinte" da spec mais legível.
- `occurrenceOn` chama `toISOString()` sobre `new Date(\`${date}T${time}\`)`. Um horário fora do padrão `HH:mm` lança `RangeError` em vez de não gerar a ocorrência. A validação da T2 cobre esse caso pela tela. Fica só o registro de que a função pura confia nisso.
- Falta um teste para `startDate` inválido (o ramo `Number.isNaN` em `recurrence.ts:41`).
- Os testes estão bons: usam só a API pública, montam os dois lados no horário local com `at()` (resistentes ao fuso) e cobrem 31/08 com e sem ano bissexto. Não vejo acoplamento a detalhe de implementação.

## Observações fora do escopo deste diff

- `trip-form-page.ts:293` ainda aplica o validador `noFutureOccurrence` (via `hasOccurrenceAfter`). O segundo ajuste da spec (commit dd17f3d, spec linhas 69-71) removeu a regra "Nenhuma viagem cai depois de agora". Esse código é anterior ao diff e contradiz a spec atual. Ou entra na substituição do apontamento 2, ou vira Issue de manutenção.
