# Parecer de Código: Tarefa 2

**Veredito:** APROVADO

Revisei o diff inteiro (`git diff --cached`, base ed8d92f) com `docs/architecture.md` e `.agents/rules/01-angular-strict-rules.md` como régua. São 3 arquivos: `trip-form-page.ts`, `.html` e `.spec.ts`. Não alterei nenhum arquivo.

Rodei `cd apps/web && npx ng test --watch=false`: **16 arquivos e 191 testes, todos passando** (eram 186 na Tarefa 1; entraram os 5 testes de CA6). Não rodei o `ng lint`, porque o despacho só autorizou diff e testes.

## Apontamentos (bloqueiam)

Nenhum.

O diff segue as regras:
- O template usa `@if` e `@for` com `track`.
- O estado derivado está em `computed()` (`weekdaysError`, `startDateError`, `departureError`, `markedWeekdays`).
- Os validadores são de Reactive Forms tipados (`atLeastOneWeekday`, `Validators.required` nos `timesByDay`, `departureRules` como `ValidatorFn`).
- Não há `any`, acesso a dados fora de Service, segredo, URL nem CSS novo.
- A data de hoje usa o `toLocalDateKey` que já existe em `core/trips/trip.service.ts:52`. A regra não foi duplicada, e a feature importa de `core/`, o que o §3 permite.

**Sugestão 1 do parecer da T1 resolvida.** O `departureRules` agora decide pela frequência e por `sameTime` quais horários contam. O horário único escondido deixou de afetar a validação, e o comentário do construtor (`trip-form-page.ts:560-562`) foi corrigido. O terceiro teste novo prova isso pela tela: no fim, com o horário único vazio e escondido, "Publicar" fica habilitado.

**Validação cruzada entre os dois formulários: aceita.** O `tripForm` recebe `departureRules(this.scheduleForm)` e é revalidado a cada `scheduleForm.valueChanges` (`:572-574`). O desenho é consequência direta da decisão de ter dois formulários, aceita na T1. Também não há o risco que parece haver:
- Se alguém inverter a ordem dos campos, o TypeScript acusa o uso antes da inicialização (TS2729).
- `tripForm.updateValueAndValidity()` não propaga para os controles filhos, então não dispara o `resetRoute` nem a busca de CEP.

## Sugestões (não bloqueiam)

1. **`publish()` ainda ignora a frequência e o `scheduleForm`** (`trip-form-page.ts:644-668`). É a sugestão 2 da T1, repetida porque o problema continua e a T2 deixou o caminho mais fácil.
   - O `isPublishDisabled` agora checa `tripForm.invalid || scheduleForm.invalid`, mas o `publish()` só checa `tripForm.invalid`. As duas regras deixaram de coincidir.
   - No modo "Horário diferente por dia" com todos os dias preenchidos, o botão fica habilitado. O clique chama `publishTrip` com o `time` do controle escondido (`''` ou um valor antigo) e grava uma viagem avulsa.
   - A T4 resolve isso. Vale registrar que o `publish()` precisa usar a mesma condição do `isPublishDisabled`, para a guarda e o botão não voltarem a divergir. A branch não deve sair antes da T4.
2. **Regra provisória com significado diferente da definitiva** (`hasOccurrenceAfter`, `:156-181`). Ela olha só a primeira semana, mas a spec gera ocorrências por seis meses. O teste de CA6 (`trip-form-page.spec.ts`, "Nenhuma viagem cai depois de agora…") fixa esse comportamento da primeira semana. Quando a T3 trocar a função por `buildOccurrences`, ou o teste quebra ou a T3 é empurrada a manter a primeira semana. Recomendo decidir isso antes da T3 (ver a primeira observação abaixo).
3. **Duas regras de recorrência provisórias dentro do componente.** `approximateValidUntil` e agora `hasOccurrenceAfter` repetem a mesma aritmética: `new Date(\`${startDate}T00:00\`)` e avançar dia a dia comparando com `getDay()`. As duas têm `TODO #8` apontando para a T3. Vale a T3 apagar as duas da página, em vez de manter uma delas ao lado do `recurrence.ts`.
4. **Exports sem uso fora do arquivo.** `dayTimeRequiredMessage`, `NO_WEEKDAY_MESSAGE`, `START_DATE_IN_PAST_MESSAGE`, `NO_FUTURE_OCCURRENCE_MESSAGE` e `hasOccurrenceAfter` são exportados, mas o spec usa os textos literais e não testa `hasOccurrenceAfter` diretamente. É superfície pública sem consumidor. Ou o spec passa a usar as constantes, como já faz com `PAST_DEPARTURE_MESSAGE`, ou o `export` sai.
5. **Comentário fora do lugar no teste** "should show 'Informe o horário de <dia>'…". A linha "O horário único vazio fica escondido no modo por dia: não mostra mensagem nem bloqueia." vem logo antes de uma asserção que espera `['Informe o horário de saída.']`, porque o campo ainda está visível nesse ponto. O comentário descreve o que acontece depois do `chooseTimePerDay`. Basta movê-lo para depois dessa chamada.
6. **`markedWeekdays` continua sem tipo explícito** (`:434`), agora com o campo `error` a mais. É a sugestão 7 da T1, que segue valendo no código novo. Só consistência com os demais `computed<...>`.

Ponto positivo: os testes novos agem pela tela (`fill` por id, `markDays` pelos botões, `publishButton`, `.trip-form-field-error`). Não verificam flags internas, o que atende à sugestão 6 da T1.

## Observações fora do escopo deste diff

- **Para o revisor de conformidade e para o usuário:** a mensagem "Nenhuma viagem cai depois de agora" parece inalcançável com a regra de geração da própria spec.
  - A spec (`spec.md:31`) define ocorrências "de 'Começa em' até seis meses depois da primeira viagem", e "Começa em" não pode ser antes de hoje. Logo, qualquer dia marcado com horário tem ocorrência futura na semana seguinte.
  - O exemplo da linha 45 ("só hoje, com horário que já passou") só gera esse erro se a janela for a primeira semana, que é o que `hasOccurrenceAfter` implementa.
  - Exemplo concreto: começa hoje, quarta, só quarta marcada, às 08:00, que já passou. Hoje o envio é bloqueado, mesmo havendo cerca de 25 quartas futuras.
  - É ambiguidade da spec, não defeito de código. Quem decide é o usuário, de preferência antes da T3.
- O `ng lint` não foi rodado nesta revisão. Fica a cargo do fluxo antes do PR.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts
