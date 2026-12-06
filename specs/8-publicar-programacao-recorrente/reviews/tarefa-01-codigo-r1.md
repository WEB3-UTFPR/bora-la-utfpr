# Parecer de Código: Tarefa 1

**Veredito:** APROVADO

Revisei o diff inteiro (`git diff --cached`, base a8949e7) com `docs/architecture.md` e `.agents/rules/01-angular-strict-rules.md` como régua. Não alterei nenhum arquivo.

Rodei `cd apps/web && npx ng test --watch=false`: **16 arquivos e 186 testes, todos passando.** Os testes da US05 continuam verdes, então o CA10 está preservado pela suíte. Não rodei o `ng lint`, porque o despacho só autorizou testes.

## Apontamentos (bloqueiam)

Nenhum.

O diff respeita as regras:
- Componente standalone, sem `standalone: true`.
- `@if` e `@for` com `track`.
- `computed()` para o estado derivado.
- Reactive Forms tipados (`nonNullable`) e `inject()`.
- PrimeNG (`SelectButton`, `ToggleSwitch`).
- Nenhum acesso a dados fora de Service, nenhum segredo, URL ou `any`.
- CSS só no `styles.css`, com tokens.
- O `font-weight: 600` e o `outline: 3px` / `outline-offset: 2px` literais seguem o padrão já usado no arquivo (linhas 55, 66–67, 111–112 etc.).

## Avaliação das decisões do implementador

1. **Segundo `FormGroup` (`scheduleForm`): aceito.** A justificativa procede. `trip-form-page.spec.ts:966`, `:1072` e `:1127` comparam `tripForm.getRawValue()` com `toEqual`, e qualquer controle novo no `tripForm` quebraria esses testes da US05. O custo é ter duas validades que precisam ser combinadas. Hoje `isPublishDisabled` (`trip-form-page.ts:393-396`) só olha o `tripForm`. Ver sugestão 1.
2. **`timesByDay` como `FormRecord` com 6 controles fixos: aceito.** Os controles vêm de `WEEKDAYS`, então a lista de dias tem uma fonte só. Ressalva menor: o acesso `controls[String(day.value)]` é tipado como sempre definido (o projeto não usa `noUncheckedIndexedAccess`). Uma chave errada viraria `undefined` em tempo de execução sem aviso do compilador. O risco é baixo porque as chaves e as consultas saem do mesmo array.
3. **`syncScheduleControls()` com `setEnabled`: aceito**, e segue o padrão de assinatura no construtor que a página já usa (`vehicleId` → revalidação). Ver sugestões 2 e 3.
4. **`approximateValidUntil` com `// TODO #8`: aceito como provisório.** Está documentada e aponta para a T3 e o `recurrence.ts`. Ver sugestão 4.
5. **`TripFrequency` e `Weekday` na página: aceito para a T1, mas não sobrevive à T3.** Ver sugestão 5.

## Sugestões (não bloqueiam)

1. **Campo escondido ainda participa da validação do grupo (`trip-form-page.ts:212-220` e `:434`).** O comentário diz que o campo escondido "não bloqueia nem entra na validação do outro modo". Isso vale para o `Validators.required`, não para o `departureInFuture`. Esse validador é do grupo e lê `group.get('time')?.value`, que continua devolvendo o valor do controle desabilitado.
   - **Exemplo:** "Recorrente", "Começa em" = hoje, horário único já passado, e depois "Horário diferente por dia". O horário único fica escondido, mas ainda deixa o `tripForm` inválido e mostra "A saída precisa ser depois de agora." (o `@if (departureError())` está fora dos dois ramos).
   - **Recomendação:** a T2 já precisa reescrever essa regra para o modo recorrente (a spec diz que "Começa em" pode ser hoje). Vale registrar no decisões que o `departureInFuture` deve passar a considerar a frequência e que o comentário da linha 434 precisa ser corrigido.
2. **Estado intermediário: "Publicar" ignora a frequência.** No modo "Horário diferente por dia", o `tripForm.time` fica desabilitado, então o `tripForm` fica válido sem horário. Com a rota calculada, `publish()` chama `publishTrip` com `time: ''` vindo do `getRawValue()` e grava uma viagem avulsa sem horário. A T2 (botão desabilitado) e a T4 (`publishSchedule`) resolvem isso. **Não deixar a branch sair só com a T1.** Também vale o revisor de conformidade olhar isso.
3. **Reentrância em `syncScheduleControls` (`:481-492`).** `weekdays.enable()` e `sameTime.enable()` emitem `valueChanges` desses mesmos controles, que estão no `merge` da linha 435. Por isso o método roda de novo, aninhado, antes de a primeira chamada terminar. Funciona porque `setEnabled` não faz nada quando o estado já está certo, mas a ordem fica difícil de entender. Uma saída é passar `{ emitEvent: false }` nos `enable`/`disable` internos, conferindo que o `scheduleEvents` ainda recebe a mudança de status, ou ouvir só `frequency` e `sameTime` e tratar `weekdays` à parte.
4. **`approximateValidUntil` (`:124-137`): estouro de mês do `setMonth(+6)`.** Exemplo: uma primeira ocorrência em 31/08 vira 03/03 do ano seguinte, e não 28/02 ou 29/02. Como a T3 substitui essa função, a sugestão é que o `recurrence.spec.ts` da T3 tenha um caso de fim de mês e que a T3 apague a função exportada da página, sem deixar duas regras de "seis meses".
5. **`Weekday` (e provavelmente `TripFrequency`) devem ir para `core/trips/trip.model.ts` na T3.** O `buildOccurrences` em `core/trips/recurrence.ts` vai precisar do `Weekday`. Pelo architecture §3, "`core/` e `shared/` não importam features", então a T3 teria de duplicar o tipo ou violar a camada. O lugar natural é o mesmo do `TripDirection`, que já mora em `trip.model.ts`. O `WEEKDAYS` com rótulos pode ficar na página, como o `DIRECTION_OPTIONS`.
6. **Testes que dependem da estrutura interna.**
   - `trip-form-page.spec.ts` acessa `scheduleForm.controls.timesByDay.controls['1'].setValue('07:30')` e verifica `[weekdays.disabled, sameTime.disabled, timesByDay.disabled]` e `tripForm.controls.time.disabled`.
   - Acessar `page.tripForm` direto já é padrão do spec da US05, então isso não reprova. Mas esses trechos quebram se a T2 ou a T4 reorganizar os formulários (por exemplo, juntar os dois ou trocar a chave `'1'`), mesmo que a tela continue igual.
   - Dá para digitar no `#trip-form-time-1` pelo DOM e provar o efeito visível (validade ou "Publicar" habilitado) no lugar das flags `disabled`.
7. **`markedWeekdays` sem tipo de retorno explícito (`:347`)**, ao contrário dos demais `computed<...>` da página. É só consistência.

## Observações fora do escopo deste diff

- `vehicle.service.ts:90` tem `// TODO #8: Consumir vehicles() e canOfferTrips() na criação de programação recorrente (US06).` Esse TODO é anterior ao diff e é da própria #8. Conferir na T4 ou T5 se ele foi resolvido e removido.
- O `ng lint` não foi rodado nesta revisão. Fica a cargo do fluxo antes do PR.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/styles.css
