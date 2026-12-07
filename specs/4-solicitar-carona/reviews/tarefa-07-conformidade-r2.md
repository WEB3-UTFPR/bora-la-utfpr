# Parecer de Conformidade — Tarefa 7 (rodada 2)

**Veredito:** APROVADO

Escopo revisado: Tarefa 7 de `specs/4-solicitar-carona/plan.md` ("Minhas viagens": pedidos recebidos, motorista). A tarefa cobre CA1, CA3, CA6, CA7, CA8 e CA12 na tela do motorista. Os arquivos previstos foram ampliados pelo apontamento A aceito na rodada 1 e passaram a incluir `core/rides/ride.service.ts` com o `.spec.ts` e `features/trips/trip-detail/trip-detail-page.ts`.

Comparei com `specs/4-solicitar-carona/reviews/tarefa-07-decisoes-r1.md`. Na rodada 1 foram aceitos dois apontamentos:
- **A** (parecer de código): o reconhecedor de erro estava duplicado.
- **B** (que é o A do parecer de conformidade da r1): o rótulo "Aguardando confirmação do passageiro" não está na spec.

Diff no índice (`git diff --cached HEAD -- apps`), com 11 arquivos, todos dentro da lista ampliada de "Arquivos previstos". Não há alterações fora do índice em `apps/`.

Execução:
- Testes indicados (`my-trips-page.spec.ts`, `ride.service.spec.ts`, `trip-detail-page.spec.ts`): 3 arquivos e 169 testes, todos passam.
- Suíte inteira: 38 arquivos e 725 testes, todos passam. São 11 a mais que na r1 (714), e os 11 são exatamente os novos casos de `isRideServiceError`.
- `ng lint`: "All files pass linting."

## Correções da rodada 1
| Apontamento aceito | Situação | Onde |
| --- | --- | --- |
| A (código): `RIDE_ERROR_CODES` mais `isRideServiceError` estavam duplicados nas duas telas. O reconhecedor deveria ficar em `core/rides/` | corrigido | `apps/web/src/app/core/rides/ride.service.ts:56-75`: está exportado e é derivado de `Record<RideErrorCode, true>`, então o compilador cobra um código novo. A cópia saiu de `trip-detail-page.ts`, que agora importa de `core/rides/ride.service` (linhas 22-26). `my-trips-page.ts:8` usa o mesmo. Teste novo em `ride.service.spec.ts:1521-1542` com os 6 códigos aceitos e 5 rejeitados: código desconhecido, sem `message`, `Error`, `null` e string. Uma busca no `src/` confirma que só sobrou uma definição |
| B (conformidade): o rótulo da situação "aguardando" deve ser "Aguardando sua confirmação" | corrigido | `apps/web/src/app/features/my-trips/my-trips-page.ts:22`: `'awaiting-confirmation': 'Aguardando sua confirmação'`. O teste `my-trips-page.spec.ts:126` afirma o texto da spec. Não restou "Aguardando confirmação do passageiro" no código |

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Rota `/my-trips` só para quem entrou, filha do `AppShell` (decisão "Onde decidir") | atendido | `app.routes.ts` (rota com `signedInGuard`). Teste em `app.spec.ts`: "should ask who has not signed in to sign in when opening /my-trips…". Vai para `/auth/sign-in?returnUrl=%2Fmy-trips`, não chama a API antes de entrar e volta para a tela depois de entrar |
| Link "Minhas viagens" no menu só para quem entrou | atendido | `navigation.html` (dentro de `@if (isSignedIn())`). Teste em `navigation.spec.ts`: "should show \"Minhas viagens\"…" |
| CA1: o pedido aparece em "Pedidos recebidos" do motorista (lado da tela) | atendido | `my-trips-page.html` (seção `received-requests-heading`). Teste "should show the \"Pedidos recebidos\" section…". O caminho completo pelo roteador fica para a Tarefa 10 |
| Regra extra: cada pessoa vê só o primeiro nome da outra | atendido | a tela mostra `otherPersonFirstName`, que vem do serviço (Tarefa 2) |
| Tabela "Situações de um pedido": rótulos iguais aos da spec | atendido | `my-trips-page.ts:20-27`. São os seis rótulos literais da spec, e o mesmo teste afirma todos |
| CA3: aceitar chama o serviço e a tela mostra "Confirmado" | atendido | `onAccept` chama `decide`, que recarrega a lista. Teste "should accept through the service…" |
| CA6: recusar chama o serviço e mostra "Recusado" | atendido | `onDecline`. Teste "should decline…" |
| CA7: viagem lotada ou cancelada ao aceitar mostra "Não há mais vagas nesta viagem." ou "Esta viagem foi cancelada." | atendido | `decide` mostra `error.message` e recarrega a lista. Teste `it.each` com TRIP_FULL e TRIP_CANCELLED |
| CA8: pedido vencido aparece como "Encerrado: a viagem já saiu" e não oferece ações | atendido | os botões só aparecem com `situation === 'pending'`. Teste "should offer \"Aceitar\" and \"Recusar\" only for pending requests" e o caso TRIP_DEPARTED |
| Estado vazio "Nenhum pedido recebido nas suas viagens." | atendido | `my-trips-page.ts:11`. Teste "should show the empty state…" e `app.spec.ts` |
| CA12: falha de conexão ao decidir avisa, a situação não muda e dá para tentar de novo | atendido | no ramo `RIDE_FAILED` a lista não é recarregada e os botões voltam a funcionar. Teste "should tell about a connection failure while deciding…" |
| CA12: botões desabilitados durante a ação | atendido | `deciding()` controla o `[disabled]`, com uma guarda em `decide`. Teste "should disable both buttons…" |
| CA12: falha ao carregar a lista mostra "Tentar novamente" | atendido | `receivedFailure` mais `onRetryReceived`. Teste "should tell about a failure loading the list…" |
| Plano: defeito interno vai ao `ErrorHandler` com mensagem genérica e uma ação | atendido | `isRideServiceError` (agora o do `core/`) mais `errorHandler.handleError`. Os dois testes de "internal defect" passam |
| Sem regressão no detalhe (CA9, CA11, CA12 da Tarefa 6) após trocar o reconhecedor | atendido | `trip-detail-page.spec.ts` passa inteiro. O novo reconhecedor aceita o mesmo conjunto de códigos da cópia removida |
| Termos do glossário (`RideRequest`, `/my-trips`, "Minhas viagens") | atendido | iguais aos de `docs/architecture.md` |
| Escopo: nada de "Meus pedidos" (Tarefa 8) nem de placa e cor (Tarefa 9) | atendido | o diff não traz nada das tarefas seguintes. A mudança em `core/rides/` se limita ao reconhecedor autorizado na triagem |

## Apontamentos

(nenhum)

Nota fora do diff de `apps/`, que não é apontamento: o índice também traz `specs/4-solicitar-carona/plan.md` modificado. É a ampliação dos "Arquivos previstos" da Tarefa 7, que a triagem da rodada 1 autorizou.
