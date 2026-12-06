# Parecer de Código: Tarefa 2 (rodada 2)

**Veredito:** APROVADO

Li o diff inteiro (`git diff --cached`, base ac6da73), o parecer de código r1 e `tarefa-02-decisoes-r1.md`. A régua foi `docs/architecture.md` e `.agents/rules/01-angular-strict-rules.md`. Não alterei nenhum arquivo.

Rodei `cd apps/web && npx ng test --watch=false`: **18 arquivos e 208 testes, todos passando.**

**Apontamentos aceitos na r1 e como foram corrigidos:**
1. **Checagem de "nenhuma ocorrência no futuro" só na primeira semana (aceito: "Tirar a regra"): corrigido.**
   - `hasOccurrenceAfter` foi removida.
   - O `departureRules` (`trip-form-page.ts:231`) agora só aplica o `startDateInPast` no modo recorrente. O comentário explica que, se o horário de hoje já passou, a programação começa na semana seguinte.
2. **Regra "Nenhuma viagem cai depois de agora" (aceito: "Tirar a regra"): corrigido.**
   - Saíram `NO_FUTURE_OCCURRENCE_MESSAGE`, o erro `noFutureOccurrence` e o ramo correspondente do `departureError`.
   - Nenhuma referência sobrou no código de produção.
   - O teste de CA6 foi reescrito para o comportamento novo, pela tela: começa hoje com o horário já passado, não mostra erro, mostra "Válido até 11/09/2030" e deixa "Publicar" habilitado, tanto no horário único quanto no modo por dia.
   - O `plan.md` (Tarefa 2) foi alinhado.

**Defeito novo:** nenhum encontrado.
- O `departureError` deixou de ler `scheduleEvents()`. Isso está correto, porque agora ele só depende do erro `departureInPast` do `tripForm`.
- A troca de frequência continua revalidando o `tripForm`: o `scheduleForm.valueChanges` chama `tripForm.updateValueAndValidity()`, e o `formEvents` vem do `tripForm.events`.
- Isso resolve também a sugestão 2 da r1 (regra provisória presa à primeira semana) e parte da sugestão 4 (exports sem uso: `NO_FUTURE_OCCURRENCE_MESSAGE` e `hasOccurrenceAfter` saíram).

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

- **`departureRules` recebe o `scheduleForm` inteiro, mas só lê `frequency`** (`trip-form-page.ts:231`). Não há prejuízo hoje. Se a T4 não voltar a precisar do grupo, dá para estreitar o parâmetro para o controle `frequency`, o que deixa a dependência cruzada entre os dois formulários menor e mais explícita.
- **Exports sem consumidor externo continuam** (`dayTimeRequiredMessage`, `NO_WEEKDAY_MESSAGE`, `START_DATE_IN_PAST_MESSAGE`). É a sugestão 4 da r1, na parte que sobrou.

## Observações fora do escopo deste diff

- O `publish()` ainda ignora o `scheduleForm` e diverge do `isPublishDisabled`. Isso é escopo da Tarefa 4, conforme o despacho. A branch não deve sair antes dela.
- O `ng lint` não foi rodado. Fica a cargo do fluxo antes do PR.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/plan.md
