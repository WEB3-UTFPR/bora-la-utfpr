# Parecer de Código: Tarefa 4 (US06, Issue #8), rodada 1

**Veredito:** COM APONTAMENTOS (2 bloqueiam)

O que rodei em `apps/web` em cima do diff staged (`git diff --cached`, base 74e5ddd):
- `npx ng test --watch=false`: 18 arquivos e 228 testes, todos passaram.
- `npx ng lint`: nenhum erro.
- `npx prettier --check` nos arquivos alterados: tudo formatado.
- `npx ng build`: gerou o bundle, mas com o aviso de orçamento (513,54 kB contra o limite de 500 kB). Detalhe nas observações.

Nenhum arquivo foi alterado.

## Apontamentos (bloqueiam)

1. **Depois de uma falha, o id da programação salva continua guardado mesmo que a pessoa mude o formulário. A nova tentativa mistura ocorrências antigas e novas.** Locais: `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:472`, `:657`, `:705` e `apps/web/src/app/core/trips/trip.service.ts:355-373`.
   Regras envolvidas:
   - architecture.md §5.1: cada ocorrência é uma `Trip` "ligada à programação que a gerou por `recurringScheduleId`", e `RecurringSchedule` guarda `offeredSeats`, `vehicleId`, `route` e `weeklyDepartureTimes`.
   - architecture.md §2.1, "Operações atômicas": "repetir uma operação já concluída não pode duplicar seus efeitos".

   Prejuízo concreto: a falha deixa os campos editáveis, e o teste "keep the fields and allow a new try" prova isso. Nenhuma mudança no `tripForm` ou no `scheduleForm` limpa `this.scheduleId`. Já na nova tentativa, `publishSchedule` não cria nada que já exista, comparando só o `departureAt`. Um cenário que quebra:
   - O desfazer falha numa viagem já criada, e a programação fica salva (caso coberto pelo teste "keep the schedule and give back its id…").
   - A pessoa troca segunda 07:30 por 08:00 e toca em "Publicar".
   - Passam a existir as viagens de segunda às 07:30 que sobraram e todas as de segunda às 08:00. Todas ficam `scheduled` e aparecem na busca.
   - A programação continua gravada com `weeklyDepartureTimes {1:'07:30'}`.

   O mesmo vale para vagas, veículo e rota: as viagens que sobraram mantêm os valores antigos, as novas recebem os atuais, e o registro da programação fica com os valores da primeira tentativa. O vínculo só promete "não duplicar" quando a entrada é idêntica, e nada garante que ela seja. A correção é decisão do usuário. Dois caminhos possíveis: limpar o id quando qualquer campo mudar (o que deixa uma programação órfã para tratar), ou, na nova tentativa, reconciliar a programação e apagar as viagens que não batem mais.

2. **A falha do próprio desfazer é engolida, e a tela recebe uma mensagem falsa.** Locais: `apps/web/src/app/core/trips/trip.service.ts:432` (`catchError(() => of(false))`), `:394-397` e `:48`.
   Regras envolvidas:
   - architecture.md §2.1, "Respostas e erros": o Service normaliza o erro com `code` e `message` em português, e a tela só mostra a mensagem. Por isso a mensagem tem de descrever o que aconteceu.
   - Critério do revisor: tratamento de erro que engole a falha.

   Prejuízo concreto: quando um `DELETE` do desfazer falha, o Service sabe disso (`undone === false`). Mesmo assim devolve o mesmo `SCHEDULE_PUBLISH_FAILED` com "Nenhuma viagem foi criada.". Só que as viagens que sobraram continuam `scheduled` e ligadas à programação, ou seja, visíveis para visitantes na busca da US07. Além disso:
   - O erro do `DELETE` é descartado sem chegar ao `ErrorHandler` nem a log nenhum.
   - Se a pessoa sai da tela depois dessa mensagem, o `scheduleId` em memória se perde. As viagens ficam publicadas, ninguém sabe delas e nenhum registro aponta o problema.

   Isso confirma o ponto (1) levantado pelo implementador. O contrato do erro precisa distinguir "desfeito" de "sobrou algo", com outro texto ou outro código, em vez de afirmar algo que o Service sabe ser falso.

## Sugestões (não bloqueiam)

- **Ponto (2) do implementador, a janela de seis meses andando entre tentativas** (`trip.service.ts:328-332` e `:340-345`). Na nova tentativa, `buildOccurrences` recalcula com o `new Date()` do momento. Se uma ocorrência passou ou o dia virou, o fim da janela anda e são criadas viagens depois do `endDate` gravado. A programação nunca recebe um PATCH, então seu `startDate`/`endDate` fica diferente do `PublishedSchedule.endDate` devolvido à tela. A chance é baixa, porque a nova tentativa costuma vir em minutos. A causa é a mesma do apontamento 1 (a programação salva não é reconciliada com a tentativa), e a mesma correção resolve as duas coisas. Por isso deixo aqui, e não como apontamento à parte.
- **Ponto (3) do implementador, `firstDate`** (`trip.model.ts:74`, `trip.service.ts:384`). O campo é barato e o plano da Tarefa 5 usa "a busca da primeira ocorrência", então não é abstração especulativa. Mas `onSchedulePublished` o descarta (`scheduleSummary` só guarda `count` e `until`), e a Tarefa 5 vai mexer nesse resumo de qualquer jeito. Tanto faz manter.
- **Ponto (4) do implementador, `scheduleId: string | null = null`** (`trip.service.ts:325`). Está ok e é coerente com o `SchedulePublishError.scheduleId: string | null` que a tela devolve. O helper do teste (`trip.service.spec.ts:548`) passa `undefined` pelo parâmetro opcional, o que também funciona. Não vejo problema.
- **`scheduleSummary` é público só para o teste e para a Tarefa 5** (`trip-form-page.ts:478`). O teste do componente lê esse estado interno em vez da saída visível, o que é um acoplamento leve. A Tarefa 5 troca isso pela navegação com `state`. Vale rever lá.
- **`private scheduleId` é um campo comum, não um signal** (`trip-form-page.ts:472`). Hoje nada o renderiza, então não fere o "Signals para estado da interface" (§2). Se a correção do apontamento 1 precisar reagir a ele, a troca vem junto.
- **Defeito interno numa tentativa que criou a programação** (`trip-form-page.ts:700-709`). No caminho do `ErrorHandler`, a tela mantém o id antigo, que aqui é `null`. Se o desfazer dessa tentativa falhou, o `kept` calculado no Service se perde e a próxima tentativa cria uma segunda programação. É raro, porque exige defeito e falha no desfazer ao mesmo tempo.
- **Asserção que sempre passa** em `trip.service.spec.ts:613`, `expect(new Set(bodies).size).toBe(occurrences.length)`. Cada corpo vem de um spread novo, então a identidade dos objetos sempre difere e a linha não prova o CA5. O `toEqual` logo acima já prova uma viagem por ocorrência. Dá para apagar ou trocar por algo com sentido, como `departureAt` distintos.

## Observações fora do escopo deste diff

- `apps/web/src/app/core/trips/recurrence.ts`: o contrato `RecurrenceInput.scheduleId` / `Occurrence.id` ("gerado uma vez pela tela… ids fixos (CA8)") virou código morto. O Service e a tela passam `scheduleId: ''` e descartam `Occurrence.id`, porque o json-server ignora o id enviado. A documentação do arquivo descreve um desenho que não vale mais. É candidata a Issue de manutenção (limpar o contrato ou atualizar o comentário).
- O `ng build` avisa que o bundle inicial (513,54 kB) passou o orçamento de 500 kB. Não conferi se o aviso já existia antes do diff, porque fazer isso exigiria mexer na árvore de trabalho. O diff só acrescenta operadores RxJS ao `TripService`, então o aumento deve ser pequeno. Vale uma Issue de manutenção para conferir o orçamento.
- A remoção do `TODO #8` em `apps/web/src/app/core/vehicles/vehicle.service.ts` está justificada: `trip-form-page.ts:287-288` já consome `vehicles` e `canOfferTrips` também no modo recorrente.
- Conferi as decisões descritas no despacho e estão corretas: o envio em sequência por `concatMap`, o desfazer que apaga as viagens antes da programação, o uso do id devolvido pelo servidor e a tradução só de `HttpErrorResponse` (o defeito interno segue intacto para o `ErrorHandler`). Elas seguem o padrão do projeto. A troca por uma chamada atômica (RPC) já está marcada com o `TODO #22`, conforme §2.1.
