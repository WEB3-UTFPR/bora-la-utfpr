# Parecer de Conformidade: Tarefa 5 (rodada 1)

**Veredito:** APROVADO

O diff atende CA4 e CA9 e não encontrei apontamentos. Rodei a suíte web inteira (`ng test --watch=false` em `/home/user/bora-la-utfpr/apps/web`): 18 arquivos e 233 testes passaram.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA4, primeira parte: qualquer pessoa, inclusive visitante, que busca na US07 pelo ponto, sentido e data de uma ocorrência encontra a viagem nessa data e horário | atendido | `apps/web/src/app/core/trips/trip.service.spec.ts:792-821`. Publica a programação, busca a ocorrência do meio (21/01/2099 18:00) sem `Authorization` e sem credenciais, e confere `id`, `departureAt` e vagas. A rota `''` em `features/trips/trips.routes.ts` não tem guard e não há interceptor, então a busca fica aberta ao visitante. |
| CA4, segunda parte: logo após publicar, a busca abre já preenchida com ponto, sentido e data da primeira ocorrência (seção "Depois de publicar") | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:690-707`, prova em `trip-form-page.spec.ts:1494-1513`. Grava `lastSearch` com a data `firstDate` e navega para `/trips` com o resumo no `state`. |
| CA4 e tabela de mensagens: `"Programação publicada: <N> viagens até <DD/MM/AAAA>."`, mostrada na busca, já com a primeira ocorrência | atendido | `apps/web/src/app/features/trips/trips-page.html:4-11` e `trips-page.ts:28-47,70-74`. Prova em `trips-page.spec.ts:556-567`, que confere o texto exato `Programação publicada: 27 viagens até 13/07/2099.` e uma única viagem, "Saída às 07:30". |
| A mensagem só aparece para quem chega pela publicação (plano, Tarefa 5) | atendido | `trips-page.spec.ts:569-574` |
| CA9: sair da tela antes de publicar não cria nenhuma viagem | atendido | `trip-form-page.spec.ts:1515-1521`. Com a programação pronta para publicar, destrói a tela e verifica que não houve nenhum `POST`; o `httpMock.verify()` do `afterEach` também confere. |
| CA1, CA7, CA8 (não regressão dos testes da Tarefa 4 ajustados) | fora desta tarefa, sem regressão | `trip-form-page.spec.ts:1479-1492,1538,1575,1590`. Os testes só ganharam `stubNavigation()` e perderam as asserções sobre o signal retirado. As proibições continuam nos testes: `navigate` não é chamado após falha e `publishTrip` não é chamado. |

## Avaliação das decisões do implementador
- **Tipo `ScheduleSummary` exportado de `features/trips/trips-page.ts`:** não muda nenhum critério de aceite. É um tipo da tela, não uma entidade, e não conflita com o glossário (`RecurringSchedule`, `Trip`). O lugar certo do tipo (uma feature importando outra) é assunto do revisor de código.
- **`placeName` junto na busca guardada:** segue o padrão que a busca já usa (`trips-page.ts:124-131`, `RememberedTripSearch` em `core/trips/trip-search.store.ts`). Com isso, o link "Voltar para a busca em <local>" do detalhe continua funcionando para quem chega pela publicação. Não é escopo novo, só consistência com a US07.
- **Mensagem como texto no template com o pipe `date: 'dd/MM/yyyy'`:** produz o formato exigido pela spec, e o teste confere a string exata. O `DatePipe` lê `YYYY-MM-DD` como data local, então a data não muda de dia por causa do fuso.
- **Signal público `scheduleSummary` retirado da tela do formulário:** era só um estado de passagem da Tarefa 4. A spec não pede esse estado no formulário, então a retirada não tira nada do que foi pedido.
- **Testes da Tarefa 4 ajustados para a navegação:** os ajustes foram só os necessários. Nenhuma asserção que prova critério foi enfraquecida (ver linha CA1/CA7/CA8 acima).

## Observações (não são apontamentos)
- A spec fixa o texto literal `"<N> viagens"`. Se uma programação tiver uma única ocorrência, a tela mostra "1 viagens". Seguir o texto da spec está conforme; se quiserem o singular, a decisão é do usuário, mudando a spec.
- O teste do CA9 prova o comportamento destruindo o componente (`fixture.destroy()`), não por uma navegação de rota real. Como a tela não tem envio automático nem envio ao sair, isso basta para o critério.

## Apontamentos
