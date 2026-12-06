# Plano — Issue #8

## Decisões técnicas

- **Regras de Angular e estilo:** as mesmas das US04, US05 e US07 (`.agents/rules/01-angular-strict-rules.md`): standalone, Signals, `inject()`, `@if`/`@for`, Reactive Forms tipados, PrimeNG, estilos só em `apps/web/src/styles.css` com tokens. Os erros seguem o padrão da US05: só erro HTTP vira mensagem de rede; defeito interno vai para o `ErrorHandler` e mostra a mensagem genérica com uma ação.
- **Mesma tela:** `features/trips/trip-form/trip-form-page` ganha o controle `frequency` (`'once' | 'weekly'`, padrão `'once'`). Com `'weekly'` aparecem os dias da semana, o horário único ou por dia, e o campo de data passa a ser "Começa em". Os testes da US05 não mudam (CA10).
- **Dias e horários:** `weekdays` (dias marcados, 1–6, segunda a sábado), `timePerDay` ("Horário diferente por dia", boolean, padrão `false`), `time` (horário único) e `timesByDay` (um horário por dia marcado). Validadores no próprio formulário.
- **Gerar as ocorrências (função pura):** `core/trips/recurrence.ts` com `buildOccurrences({ startDate, weekdays, timesByDay }, now)`. Devolve, em ordem, data e horário locais de cada ocorrência, da primeira depois de agora até seis meses depois dela (RN11). Ocorrências no passado ficam de fora: se o horário de hoje já passou, a programação começa na semana seguinte, sem erro (segundo ajuste da spec). A tela usa `lastOccurrenceDate` para o "Válido até". Sem Angular, fácil de testar.
- **Identificador fixo (CA8):** a programação recebe um `id` gerado uma vez quando a pessoa começa a preencher e guardado na tela enquanto ela não sai. Cada ocorrência tem `id = <idDaProgramação>-<AAAAMMDD>-<HHmm>`. Repetir o envio usa os mesmos ids.
- **Publicar tudo ou nada (CA7, CA8):** `TripService.publishSchedule(input)`:
  1. `GET /trips?recurringScheduleId=<id>` para saber o que já existe (sobra de uma tentativa interrompida);
  2. `POST /recurringSchedules` (se ainda não existir) e um `POST /trips` para cada ocorrência que falta, com `recurringScheduleId`, `status: 'scheduled'` e os mesmos campos da US05;
  3. se algum passo falhar, `DELETE` das viagens e da programação criadas nesta tentativa, e o erro vira `{ code: 'SCHEDULE_PUBLISH_FAILED' }`.
  `// TODO #22`: na E3 isso vira uma única chamada atômica no Supabase.
- **Depois de publicar (CA4):** a tela grava na `TripSearchStore` (US07) o ponto, o sentido e a data da primeira ocorrência e navega para `/trips` com `state: { scheduleSummary: { count, until } }`. A `TripsPage` mostra a mensagem de sucesso quando chega por esse caminho.
- **Contrato do `db.json`:** coleção nova `recurringSchedules` (vazia), com os campos do glossário (`id`, `driverId`, `vehicleId`, `origin`, `destination`, `route`, `offeredSeats`, `startDate`, `endDate`, `weeklyDepartureTimes`), além de `direction` e `meetingAddress`. As viagens ganham `recurringScheduleId`.

## Tarefas

- [x] **Tarefa 1 — Escolher entre viagem avulsa e recorrente, com dias e horários**
  - Cobre: CA10, CA2 e CA3 (parte da tela).
  - Teste primeiro: `trip-form-page.spec.ts` prova que a tela abre em "Viagem Avulsa" igual à US05; que ao escolher "Recorrente (Semestre)" aparecem os dias de segunda a sábado, o horário único e o aviso "Válido até <DD/MM/AAAA>"; que "Horário diferente por dia" mostra um horário para cada dia marcado e esconde o único; e que voltar para "Viagem Avulsa" esconde tudo isso.
  - Arquivos previstos: `trip-form-page.ts`, `.html`, `.spec.ts`, `styles.css`.

- [x] **Tarefa 2 — Validar a programação antes de publicar**
  - Cobre: CA6.
  - Teste primeiro: `trip-form-page.spec.ts` prova cada mensagem nova da spec (nenhum dia, horário vazio único e por dia, "Começa em" no passado) e "Publicar" desabilitado com cada uma, mesmo com a rota calculada; e que começar hoje com o horário de hoje já passado não mostra erro (a regra "Nenhuma viagem cai depois de agora" saiu da spec).
  - Arquivos previstos: `trip-form-page.ts`, `.html`, `.spec.ts`.

- [x] **Tarefa 3 — Gerar as ocorrências de seis meses**
  - Cobre: CA1, CA2, CA3 (as datas e os horários).
  - Teste primeiro: `recurrence.spec.ts` prova os dias certos por seis meses a partir da primeira ocorrência, o horário por dia e o horário único, que ocorrências já passadas ficam de fora, e os ids fixos (o mesmo dado gera os mesmos ids).
  - Arquivos previstos: `core/trips/recurrence.ts`, `recurrence.spec.ts`.

- [ ] **Tarefa 4 — Publicar tudo ou nada, sem duplicar**
  - Cobre: CA1, CA5, CA7, CA8.
  - Teste primeiro: `trip.service.spec.ts` prova os `POST` da programação e de cada ocorrência (cada uma com as próprias vagas e `recurringScheduleId`); que uma falha no meio apaga o que foi criado e devolve `SCHEDULE_PUBLISH_FAILED`; que uma nova tentativa não recria o que já existe; `trip-form-page.spec.ts` prova a mensagem de falha com os campos mantidos, o botão desabilitado enquanto envia e a nova tentativa com o mesmo id.
  - Arquivos previstos: `core/trips/trip.model.ts`, `trip.service.ts`, `trip.service.spec.ts`, `trip-form-page.ts`, `.html`, `.spec.ts`, `db.json`.

- [ ] **Tarefa 5 — Mostrar a programação publicada na busca**
  - Cobre: CA4, CA9.
  - Teste primeiro: `trip-form-page.spec.ts` prova a ida para `/trips` com a busca da primeira ocorrência e o resumo no `state`, e que sair da tela antes de publicar não faz nenhum `POST`; `trips-page.spec.ts` prova a mensagem "Programação publicada: N viagens até DD/MM/AAAA." só quando chega por publicação; `trip.service.spec.ts` prova que uma ocorrência publicada aparece na busca da US07 para visitante.
  - Arquivos previstos: `trip-form-page.ts`, `.spec.ts`, `features/trips/trips-page.ts`, `.html`, `.spec.ts`, `trip.service.spec.ts`.

## Critérios sem tarefa
