# Auditoria final da Issue #8 (US06, "Publicar uma programação recorrente")

**Veredito:** NÃO PRONTO. Uma pendência bloqueia o PR, e ela se resolve com uma decisão do Gabriel sobre o texto da spec ou com uma Issue nova. O código, os testes e a documentação estão de acordo com todos os critérios de aceite.

Base da auditoria:
- o diff inteiro da branch (`git diff origin/develop...HEAD`, 18 commits e 47 arquivos);
- o `spec.md`, com os cinco ajustes;
- o `plan.md`, lido só para cruzar a cobertura das tarefas;
- todas as decisões de triagem. O apontamento E da Tarefa 4, rodada 2, foi recusado e não foi reaberto.

Não alterei nenhum arquivo.

Comandos rodados em `/home/user/bora-la-utfpr/apps/web`:
- `npx ng test --watch=false`: 18 arquivos e 238 testes, todos passaram.
- `npx ng lint`: "All files pass linting."
- `npx ng build`: o bundle foi gerado, com o aviso de orçamento de 513,54 kB contra 500 kB. Esse aviso já existia: a US07 aceitou 510 kB em `specs/9-encontrar-caronas/reviews/tarefa-06-decisoes-r1.md:11`.

## Critérios de aceite da spec

| # | Critério | Situação | Evidência (arquivo:linha / teste) |
| --- | --- | --- | --- |
| CA1 | Uma viagem `scheduled` por dia marcado, da primeira ocorrência até 6 meses depois dela, todas ligadas à mesma programação | atendido | `core/trips/recurrence.ts:41-63` (janela de 6 meses, inclusive, com fim de fevereiro tratado), `core/trips/trip.service.ts:384-454` (`POST /recurringSchedules` e depois um `POST /trips` por ocorrência, com `recurringScheduleId: id` em `:434` e `status: 'scheduled'` em `:178`). Testes: `recurrence.spec.ts` ("one occurrence per marked day…", 54 ocorrências; casos 31/08 → 28/02 e 29/02), `trip.service.spec.ts:631`, `trip-form-page.spec.ts:1479` |
| CA2 | "Horário diferente por dia": cada ocorrência sai no horário do seu dia | atendido | `trip-form-page.ts` (`departureTimesByDay`, `syncScheduleControls`), `recurrence.spec.ts` ("time of each day… (CA2)"), `trip-form-page.spec.ts:381` e `:392` |
| CA3 | Horário único vale para todos os dias marcados | atendido | `recurrence.spec.ts` ("same time on every marked day (CA3)"), `trip-form-page.spec.ts:313` e `:381` |
| CA4 | Qualquer pessoa, inclusive visitante, encontra a ocorrência na US07; depois de publicar, a mensagem de sucesso aparece na busca já mostrando a primeira ocorrência | atendido | `trip-form-page.ts:690` (grava `lastSearch` com `firstDate` e navega para `/trips` com `scheduleSummary`), `trips-page.ts:40` e `:117` (singular e plural, quinto ajuste), `trips-page.html` (mensagem). Testes: `trip.service.spec.ts:930` (visitante), `trip-form-page.spec.ts:1494`, `trips-page.spec.ts:557`, `:569` e `:577` |
| CA5 | Cada ocorrência é uma viagem separada, com as próprias vagas | atendido, no alcance da spec | Um registro `trips` por ocorrência, cada um com o seu `offeredSeats` (`trip.service.spec.ts:631`, que também confere `departureAt` distintos). A prova com passageiro fica para a US08, como a spec permite |
| CA6 | Cada problema mostra sua mensagem e "Publicar" fica desabilitado | atendido | `trip-form-page.ts:235` (dias), `:245` ("Começa em" no passado), `:481` (`isPublishDisabled` considera os dois formulários). Testes: `trip-form-page.spec.ts:536`, `:552`, `:564`, `:593`, `:610` (segundo ajuste) e `:1523`. Os textos conferem com a tabela de mensagens |
| CA7 | Na falha, nada fica publicado, a mensagem aparece, os campos ficam e o botão fica desabilitado durante o envio | atendido | `trip.service.ts:496` (`undo`: viagens primeiro, programação por último), `:48` e `:52` (as duas mensagens, textos exatos da spec). Testes: `trip.service.spec.ts` (falha de rede e 500 no meio, falha ao criar a programação, falha do desfazer), `trip-form-page.spec.ts:1537`, `:1555` e `:1608` |
| CA8 | A nova tentativa não duplica; acerta a programação salva com os dados atuais e apaga o que não bate mais (terceiro e quarto ajustes) | atendido dentro da tela (ver pendência 1 sobre fechar a aba) | `trip.service.ts:221` (`reconcile` compara por programação + `departureAt` + campos comuns), `:469` (GET, depois PUT, depois DELETE das sobras, depois POST só do que falta), `trip-form-page.ts:475` (id guardado). Testes: `trip.service.spec.ts` ("create only the occurrences whose departureAt does not exist yet", "update the saved schedule…", repetidas e campos mudados), `trip-form-page.spec.ts:1574` e `:1589` |
| CA9 | Sair da tela antes de publicar não cria viagem | atendido | `trip-form-page.spec.ts:1515` (`fixture.destroy()` sem nenhum `POST`) |
| CA10 | "Viagem Avulsa" funciona exatamente como na US05 | atendido | O diff não altera nenhuma asserção dos testes da US05 em `trip-form-page.spec.ts`; só mexe em imports. Em `trips-page.spec.ts`, só acrescenta a rota `trips`. Testes novos: `trip-form-page.spec.ts:291` e `:424`. Suíte inteira verde |

Cobertura do plano: as cinco tarefas estão marcadas e cobrem CA1 a CA10. A seção "Critérios sem tarefa" está vazia, como deveria. Todas as rodadas 2 saíram APROVADO, exceto o apontamento E da Tarefa 4, que foi recusado com justificativa registrada em `tarefa-04-decisoes-r2.md`.

## Pendências que bloqueiam o PR

1. **A seção "Abandono no meio" promete algo que o código não faz.**
   - **O que a spec diz:** em `specs/8-publicar-programacao-recorrente/spec.md:102-104`, "Se a pessoa fechar a aba no meio do envio, algumas ocorrências podem ficar salvas no MVP; ao publicar de novo a mesma programação, elas não se repetem (CA8)".
   - **O que o código faz:** o id da programação vive só na memória do componente (`apps/web/src/app/features/trips/trip-form/trip-form-page.ts:475`). Depois de fechar a aba, ou de navegar para outra tela durante o envio, a nova publicação cria outra programação. As viagens que sobraram continuam `scheduled`, aparecem na busca da US07 e passam a ter duplicatas.
   - **Agravante na navegação interna:** a assinatura usa `takeUntilDestroyed(this.destroyRef)` (`trip-form-page.ts:656`). Sair da tela no meio do envio cancela a cadeia, e o `undo` (`trip.service.ts:496`) não roda.
   - **De onde vem a divergência:** a tabela da spec (`spec.md:32`) e o quarto ajuste (`spec.md:78-82`) já limitam o "sem duplicar" a "sem sair da tela", e o código segue esse recorte. O parágrafo de abandono ficou com o texto de antes do terceiro ajuste.
   - **Fora do apontamento E:** o E trata da mensagem de uma nova tentativa que falha. Este ponto trata de duplicar depois de sair da tela.
   - **Decisão do Gabriel, uma de duas:**
     - (a) ajustar o texto de "Abandono no meio" como sexto ajuste: depois de sair da tela no meio do envio, as viagens já salvas ficam publicadas no MVP e uma nova publicação não as reconhece. Isso pode virar dívida do `// TODO #22`.
     - (b) abrir uma Issue nova para guardar o id fora da memória ou desfazer ao sair da tela.

   Pela constituição, não cabe implementar isso dentro deste PR sem a decisão dele.

## Observações que não bloqueiam (candidatas a Issue de manutenção)

1. **Ids das ocorrências sem uso.** `apps/web/src/app/core/trips/recurrence.ts:13`, `:25` e `:77` ainda montam ids `<scheduleId>-<AAAAMMDD>-<HHmm>` "para o CA8". Desde o terceiro ajuste eles não são gravados, e o `TripService` passa `scheduleId: ''`. Os dois testes "fixed id… (CA8)" em `recurrence.spec.ts` provam um contrato que ninguém usa, e o rótulo CA8 deles engana. Os revisores das Tarefas 4 e 5 já registraram isso.
2. **CSS sem uso.** `apps/web/src/styles.css:395` tem a regra `.trip-form-times-by-day legend`, mas o `<fieldset>` do template não tem `<legend>`; ele usa `aria-labelledby`.
3. **Orçamento do bundle inicial.** O total está em 513,54 kB, contra o limite de 500 kB. O aviso vem da US07 e ainda cresce um pouco. Não é erro de build.
4. **Sugestões da rodada 2 da Tarefa 4 que ficaram em aberto** (`tarefa-04-codigo-r2.md`): `COMMON_FIELD_KEYS` não está travada pelo tipo; `sameTrip` usa `JSON.stringify`, que depende da ordem das chaves; e o erro do DELETE no desfazer não é registrado. Tudo isso é aceitável no MVP com o `TODO #22`.

## Documentação

- **prd.md:** ok. US06 passou para `Live` em `docs/prd.md:156`, e o histórico 1.0.3 está em `:401`.
- **architecture.md:** ok.
  - O glossário de `RecurringSchedule` ganhou `direction` e `meetingAddress` (`docs/architecture.md:295`).
  - O §6 tem duas linhas da US06 (`:423-424`) e um parágrafo explicando o desfazer feito pelo app e a identidade programação + `departureAt`.
  - O histórico 1.5.0 está em `:463`.
  - A coleção `recurringSchedules` aparece no `db.json`.
- **specs/README.md:** ok. A linha #8 diz "Aprovada, implementada (5 tarefas)", com a observação sobre o `TODO #22` e o CA5 completo ficando para a US08.
- **Dívida declarada:** ok.
  - `// TODO #22`: `apps/web/src/app/core/trips/trip.service.ts:381`.
  - `// TODO #11`: `trip.service.ts:401`.
  - As Issues #22 ("Migrar autenticação simulada para Supabase Auth na E3") e #11 ("US02 — Entrar e sair da conta") estão abertas, conferido pela API REST.
  - O `// TODO #8` antigo de `vehicle.service.ts` foi removido corretamente, porque agora é consumido.
- **Escopo do PR:** nada fora da spec. As mudanças paralelas servem à história: `toLocalDateKey` foi para `local-date.ts` (decisão 3 da Tarefa 3), e o diff acrescenta estilos da tela e a rota `trips` no teste da `TripsPage`.

## Matéria-prima para "O que este PR faz e por quê"

- A tela `/trips/new` ganhou a escolha "Viagem Avulsa" / "Recorrente (Semestre)", com dias de segunda a sábado, horário único ou por dia, "Começa em" e o aviso "Válido até". A viagem avulsa continua idêntica à US05.
- `buildOccurrences` (função pura em `core/trips/recurrence.ts`) gera uma viagem por dia marcado durante seis meses a partir da primeira ocorrência futura (RN11). A mesma regra alimenta o "Válido até" da tela e o envio.
- `TripService.publishSchedule` grava a programação e depois cada ocorrência, em sequência. Na falha, desfaz o que aquela tentativa criou, porque o json-server não tem transação. A troca por uma chamada atômica no Supabase fica com o `TODO #22`.
- A nova tentativa reaproveita a programação salva e a acerta com o formulário atual, sem duplicar. A identidade de cada viagem é programação + data e hora de saída, porque o json-server descarta o id enviado (terceiro e quarto ajustes).
- Depois de publicar, a busca da US07 abre na primeira ocorrência com "Programação publicada: N viagens até DD/MM/AAAA." (singular quando há uma só viagem).
