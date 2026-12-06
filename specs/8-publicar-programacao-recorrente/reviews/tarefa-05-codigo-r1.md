# Parecer de Código: Tarefa 5 ("Mostrar a programação publicada na busca", CA4 e CA9), rodada 1

**Veredito:** APROVADO

Diff revisado: `git diff --cached` (base HEAD e2b994c), 6 arquivos, +189/−21.
O que rodei em `apps/web`:
- `npx ng test --watch=false`: 18 arquivos e 233 testes, todos passaram.
- `npx ng lint`: todos os arquivos passam.
- `npx ng build`: o build sai, com um aviso de orçamento do bundle inicial (veja as observações fora do escopo).
- `npx prettier --check` nos 6 arquivos do diff: formatação OK.

## Conferência contra o architecture.md
- **§2.1 (o componente não fala com o servidor):** nenhuma tela chama o `HttpClient`. A busca da primeira ocorrência sai do `TripService` pelo fluxo que já existe (`runSearch`). Está OK.
- **§2, padrões:** dependências entram por `inject()` (`TripSearchStore` e `Router`). O template usa `@if (...; as summary)`. A data é formatada com o `DatePipe` (ID "Pipes para formatação"), sem formatação manual no TS. Está OK.
- **§3, dependências entre features:** `trip-form-page.ts:59` importa `ScheduleSummary` de `../trips-page`. As duas telas são da mesma feature (`features/trips`), então a regra não proíbe. A busca lembrada passa pelo `TripSearchStore` em `core/`, que é o Service compartilhado previsto em §3 e no ID15. Está OK.
- **§4, roteamento:** o resumo vai no `state` da navegação e é lido com `Router.currentNavigation()?.extras.state`. É o mesmo caminho do "Viagem publicada!" da US05 (`trip-detail-page.ts:35-36`), então não cria um segundo padrão. A leitura do `state` valida o formato (`count` número, `until` texto) e devolve `null` quando ele não serve. Isso trata um formato inesperado e não engole falha. Está OK.
- **Testes:**
  - `trips-page.spec.ts` usa `RouterTestingHarness` com navegação real e verifica o que aparece na tela (texto e `role="status"`), não detalhes internos.
  - `trip-form-page.spec.ts` verifica o contrato da navegação (URL e `state`) e o estado do store, que é o que a outra tela consome.
  - O `afterEach` remove `LAST_TRIP_SEARCH_KEY`, então a busca lembrada não vaza entre testes.
  - Os `stubNavigation()` acrescentados nos testes de sucesso da Tarefa 4 só evitam uma navegação real. Não alteram as asserções da Tarefa 4.
  - Nenhum teste fica acoplado a detalhe de implementação.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
1. **O mesmo código para montar a busca lembrada com o nome do local aparece em dois lugares:** `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:693-701` e `apps/web/src/app/features/trips/trips-page.ts:124-131`. Os dois procuram o `placeName` em `places()` e fazem o espalhamento condicional. Se o formato de `RememberedTripSearch` mudar, os dois lugares precisam acompanhar. Hoje são 3 linhas e a regra continua a mesma (§3: comunicação pelo Service compartilhado), por isso fica como sugestão. Se aparecer um terceiro uso, vale um helper em `core/trips/trip-search.store.ts`.
2. **O tipo `ScheduleSummary` está declarado no arquivo do componente `trips-page.ts:32`, e o formulário o importa de lá (`trip-form-page.ts:59`).** O import some na compilação, então não pesa no bundle. Mas é um contrato entre duas telas morando dentro de uma delas. Ficaria mais claro junto dos modelos da feature, ou em `core/trips/trip.model.ts`, ao lado de `PublishedSchedule`, de onde os dados saem.
3. **A mensagem pode reaparecer em "voltar" e em "recarregar".** Com navegação por `popstate` ou recarga da página, o Angular devolve o `history.state` em `currentNavigation().extras.state`. Assim, quem publica, abre um resultado e volta com o botão do navegador pode ver de novo "Programação publicada: ...". Isso contradiz o comentário em `trips-page.ts:70-73` ("quem abre a busca de outro jeito não vê nada"). O padrão é o mesmo do detalhe da US05, que já tem esse comportamento. Se for considerado defeito, é decisão de conformidade e de manutenção conjunta das duas telas, não desta tarefa.
4. **`readScheduleSummary` (`trips-page.ts:40-47`) aceita qualquer texto em `until`.** Um valor que não seja data faria o `DatePipe` lançar erro na renderização. Hoje só a tela da programação preenche esse `state`, então o risco é baixo. Testar o formato `YYYY-MM-DD` daria a mesma robustez que `isTripSearch` tem em `trip-search.store.ts`.
5. **Plural:** com `count === 1`, a mensagem do template (`trips-page.html:6-7`) fica "1 viagens". O `I18nPluralPipe` já está importado na página (`trips-page.ts:2,61`). Se a spec admitir programação com uma única ocorrência, cabe ao revisor de conformidade e ao usuário decidir.

## Observações fora do escopo deste diff
- `npx ng build` avisa: "bundle initial exceeded maximum budget. Budget 500.00 kB was not met by 13.54 kB (513.54 kB)". As mudanças desta tarefa ficam no chunk lazy de `trips` (o import de `ScheduleSummary` é só de tipo), então o aviso quase certamente veio de antes. Candidato a Issue de manutenção, a confirmar na `develop`.
- O "voltar" e o "recarregar" que reexibem a mensagem de sucesso (sugestão 3) também valem para "Viagem publicada!" em `apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts:35-36` (US05). Também é candidato a Issue de manutenção.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.spec.ts

Nenhum arquivo foi alterado nesta revisão.
