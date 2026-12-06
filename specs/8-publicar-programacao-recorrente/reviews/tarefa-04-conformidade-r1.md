# Parecer de Conformidade — Tarefa 4

**Veredito:** APROVADO

Não há apontamentos. Os 228 testes de 18 arquivos passam (`npm run test:ci`). Os quatro pontos levantados pelo implementador estão avaliados mais abaixo. Dois deles (1 e 2) são lacunas da spec, não defeitos de implementação, e vão para a triagem do usuário.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1: uma viagem `scheduled` por dia marcado, da primeira ocorrência até seis meses depois, todas ligadas à mesma programação | atendido | `apps/web/src/app/core/trips/trip.service.ts:323-402`; testes "should POST /recurringSchedules…" e "should POST /trips once per occurrence…" em `trip.service.spec.ts` |
| CA1 (tela): a tela publica pela programação, não como viagem avulsa | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:648-668`; teste "should publish the schedule with publishSchedule…" |
| CA5: cada ocorrência é uma viagem separada, com as próprias vagas | atendido (a prova com passageiro fica para a US08, como diz a spec) | `trip.service.ts:368-377`. Há um `POST /trips` por ocorrência, cada um com `offeredSeats` próprio |
| CA7: falha no meio desfaz o que foi salvo (viagens primeiro, programação por último) e devolve `SCHEDULE_PUBLISH_FAILED` com o texto da spec | atendido | `trip.service.ts:390-399`, `422-434`; `it.each` de rede e 500, e o caso "should not delete anything when creating the schedule itself fails" |
| CA7: mensagem mostrada, campos mantidos, nova tentativa possível, botão desabilitado enquanto envia | atendido | `trip-form-page.ts:628-668`, `703-710`; testes "should show the schedule publish message…" e "should disable "Publicar" while sending…" |
| CA7: só erro HTTP vira a mensagem de rede; defeito interno mostra a mensagem genérica da spec | atendido | `trip.service.ts:396-397`, `trip-form-page.ts:703-710`; o texto "Algo deu errado ao publicar a programação…" é conferido por teste |
| CA8: a nova tentativa sem sair da tela reaproveita o id e cria só as ocorrências cujo `departureAt` ainda não existe (terceiro ajuste) | atendido | `trip.service.ts:356-372`, `406-414`; `trip-form-page.ts:472`, `705`; testes "should GET the trips of the saved schedule…", "should try again with the schedule id…" e "should forget the schedule id…" |
| Glossário (`docs/architecture.md:294-295`): `RecurringSchedule` com `startDate`, `endDate`, `weeklyDepartureTimes`; `Trip.recurringScheduleId` | atendido | `trip.service.ts:71-97`; `db.json` ganha `recurringSchedules: []` |
| CA4 / CA9 (navegar para a busca, mensagem de sucesso, abandono) | fora desta tarefa (Tarefa 5) | o teste confirma que ainda não há navegação |
| CA10: a viagem avulsa continua como na US05 | atendido (regressão) | os testes da US05 continuam passando; o ramo avulso fica em `trip-form-page.ts:669-686` |

## Apontamentos

(nenhum)

## Avaliação dos pontos levantados pelo implementador (para a triagem, não são apontamentos)

1. **O desfazer falha, mas a mensagem diz "Nenhuma viagem foi criada"** (`trip.service.ts:390-399`, `422-434`)
   A implementação faz o que a spec pede: desfaz e mostra a mensagem com o texto exato da tabela "Mensagens exibidas". A spec só não prevê o caso em que o próprio desfazer falha. Esse caso é provável: quando a conexão cai, os `DELETE` tendem a falhar também. Aí o CA7 ("nenhuma viagem dessa programação fica publicada") não se cumpre, e a mensagem afirma algo falso.
   O id fica guardado, então a nova tentativa sem sair da tela completa sem duplicar (CA8). Se a pessoa sair da tela, porém, as viagens que sobraram continuam publicadas e aparecem na busca. É o mesmo efeito que a seção "Abandono no meio" aceita, no MVP, só para quem fecha a aba.
   Isso é uma lacuna da spec. Cabe ao usuário decidir se aceita isso no MVP (com o `TODO #22`) ou se a spec ganha outra mensagem ou outro comportamento.

2. **"Agora" avança entre duas tentativas** (`trip.service.ts:329-333`, `356-358`)
   Só acontece na nova tentativa com id guardado, ou seja, depois de um desfazer parcial ou de um defeito interno, e se a primeira ocorrência passou nesse meio tempo. O CA8 continua atendido: nenhuma ocorrência é criada duas vezes, porque a identidade é a programação mais o `departureAt`.
   O que fica inconsistente: a janela desloca uma semana, então nasce uma ocorrência a mais no fim, e o `startDate`/`endDate` da programação já salva não é atualizado. A spec não define se esses campos precisam acompanhar as viagens. Isso não viola nenhum CA.
   Um caso parecido, também fora do texto da spec: se a pessoa mudar dias ou horários entre duas tentativas com id guardado, as sobras da configuração antiga continuam ligadas à programação. A spec fala em repetir "a mesma programação". Cabe ao usuário decidir se isso vira Issue nova.

3. **Campo `firstDate` em `PublishedSchedule`** (`apps/web/src/app/core/trips/trip.model.ts:73-74`)
   Não é escopo inflado. A spec pede, em "Depois de publicar" e no CA4, a busca "já preenchida com… a data da primeira ocorrência". O campo é testado, mas esta tarefa ainda não o consome (`scheduleSummary` usa só `count`/`until`). Quem vai usá-lo é a Tarefa 5.

4. **Assinatura `scheduleId: string | null = null` no lugar de `scheduleId?`** (`trip.service.ts:323-326`)
   Não afeta conformidade. O comportamento é o descrito no plano. Se for o caso, quem avalia é o revisor de código.

## Outras observações (sem apontamento)

- `apps/web/src/app/core/vehicles/vehicle.service.ts:90`: foi removido o comentário `// TODO #8` ("Consumir vehicles() e canOfferTrips() na criação de programação recorrente"). O arquivo não está na lista do plano para esta tarefa. A remoção se justifica: a programação usa a mesma tela, que já consome `vehicles()` e `canOfferTrips()` (`trip-form-page.ts:288`, `trip-form-page.html:10`, `247`).
- Defeito interno (erro não HTTP) com o desfazer também falhando numa programação criada nesta tentativa: a tela não recebe o id (`trip-form-page.ts:703-710`). A nova tentativa então cria outra programação, e as sobras da anterior continuam publicadas. Para isso acontecer é preciso um defeito interno no meio do envio e ainda a falha do desfazer, o que é bem improvável. Fica só como registro, ligado ao ponto 1.
- A asserção `new Set(bodies).size` em `trip.service.spec.ts` ("nenhum corpo é o mesmo objeto de outro") prova pouco sozinha. O CA5 fica provado pelo `toEqual` com um `POST` por ocorrência, cada um com seu `departureAt` e seu `offeredSeats`.

Arquivos revisados:
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/spec.md
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/plan.md
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.model.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/vehicles/vehicle.service.ts
- /home/user/bora-la-utfpr/db.json
