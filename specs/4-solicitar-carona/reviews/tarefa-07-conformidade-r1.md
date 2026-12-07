# Parecer de Conformidade — Tarefa 7

**Veredito:** APONTAMENTOS

Escopo revisado: Tarefa 7 de `specs/4-solicitar-carona/plan.md` ("Minhas viagens": pedidos recebidos, motorista). Cobre CA1, CA3, CA6, CA7, CA8 e CA12 na tela do motorista. Diff no índice (`git diff --cached HEAD -- apps`), com 8 arquivos, todos dentro da lista "Arquivos previstos" da tarefa.

Execução:
- Testes da tarefa (`my-trips-page.spec.ts`, `navigation.spec.ts`, `app.spec.ts`): 3 arquivos, 36 testes, todos passam.
- Suíte inteira: 38 arquivos, 714 testes, todos passam.
- `ng lint`: passa sem nenhum problema ("All files pass linting.").

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Rota `/my-trips` só para quem entrou, filha do `AppShell` (decisão "Onde decidir"; plano "Telas e rotas") | atendido | `apps/web/src/app/app.routes.ts` (rota com `signedInGuard`); `app.spec.ts`, teste "should ask who has not signed in to sign in when opening /my-trips…": vai para `/auth/sign-in?returnUrl=%2Fmy-trips`, não chama a API antes de entrar e volta para a tela depois de entrar |
| Link "Minhas viagens" no menu só para quem entrou | atendido | `shared/layout/navigation/navigation.html` (dentro de `@if (isSignedIn())`); `navigation.spec.ts`, teste "should show \"Minhas viagens\"…": some deslogado, aparece com `href=/my-trips` logado e some de novo ao sair |
| CA1: o pedido aparece em "Pedidos recebidos" do motorista (lado da tela) | atendido | `my-trips-page.html` (seção `received-requests-heading`); spec, teste "should show the \"Pedidos recebidos\" section…". O caminho completo pelo roteador fica com a Tarefa 10 |
| Regra extra: cada pessoa vê só o primeiro nome da outra | atendido | a tela mostra `otherPersonFirstName`, que vem do serviço (Tarefa 2) |
| CA3: aceitar chama o serviço e a tela mostra "Confirmado" | atendido | `my-trips-page.ts` (`onAccept` → `decide`, que recarrega a lista); teste "should accept through the service…" |
| CA6: recusar chama o serviço e mostra "Recusado"; o motorista vê "Recusado" quando o passageiro recusa | atendido | `onDecline`; rótulo `declined` → "Recusado"; testes "should decline…" e "should show the \"Pedidos recebidos\" section…" |
| CA7: lotada ou cancelada ao aceitar → "Não há mais vagas nesta viagem." / "Esta viagem foi cancelada." | atendido | `decide` mostra `error.message` e recarrega a lista; teste `it.each` com TRIP_FULL e TRIP_CANCELLED |
| CA8: pedido vencido aparece como "Encerrado: a viagem já saiu" e não oferece ações; aceite barrado mostra a mensagem | atendido | os botões aparecem só com `situation === 'pending'`; testes "should offer \"Aceitar\" and \"Recusar\" only for pending requests" e o caso TRIP_DEPARTED do `it.each` |
| Estado vazio "Nenhum pedido recebido nas suas viagens." | atendido | `EMPTY_RECEIVED_MESSAGE` (texto igual ao da spec); teste "should show the empty state…" e também no `app.spec.ts` |
| CA12: falha de conexão ao decidir avisa, a situação não muda e dá para tentar de novo | atendido | o ramo `RIDE_FAILED` não recarrega a lista e reabilita os botões; teste "should tell about a connection failure while deciding…" |
| CA12: botões desabilitados durante a ação | atendido | `deciding()` em `[disabled]` mais a guarda em `decide`; teste "should disable both buttons…" (também prova que o segundo clique não chama o serviço) |
| CA12: falha ao carregar a lista, com "Tentar novamente" | atendido | `receivedFailure` mais `onRetryReceived`; teste "should tell about a failure loading the list…" |
| Plano: defeito interno vai ao `ErrorHandler` com mensagem genérica e uma ação | atendido | `isRideServiceError` mais `errorHandler.handleError`; os dois testes de "internal defect" |
| Termos do glossário (`RideRequest`, `/my-trips`, "Minhas viagens") | atendido | iguais aos de `docs/architecture.md` (§ rotas, linha 259; glossário 5.1) |
| Escopo: sem "Meus pedidos" (Tarefa 8) nem placa/cor (Tarefa 9) | atendido | o diff não traz nada das tarefas seguintes |

## Apontamentos
A. **Situação "aguardando" com texto que não está na spec: "Aguardando confirmação do passageiro"** — `apps/web/src/app/features/my-trips/my-trips-page.ts` (`RECEIVED_SITUATION_LABELS['awaiting-confirmation']`); a mesma afirmação está em `my-trips-page.spec.ts` (`expect(texts[1]).toContain('Aguardando confirmação do passageiro')`).
   Critério violado: tabela "Situações de um pedido" da spec, que nomeia a situação como "Aguardando sua confirmação". A decisão "Regra dos 15 minutos" diz "o pedido fica \"Aguardando sua confirmação\"". O plano, em "Decisões técnicas", diz: "Textos: todos da tabela \"Mensagens exibidas\" da spec".
   Evidência: a tela do motorista mostra um rótulo criado na implementação, e o comentário do próprio código justifica a troca ("'Aguardando sua confirmação' fala com o passageiro; para o motorista, quem confirma é ele"). A adaptação é plausível, porque o texto literal da spec ficaria errado para o motorista. Mesmo assim, é um texto de tela que a spec não define, e escolher o texto é decisão do usuário, não do implementador. Para triagem: ou se aceita o texto adaptado e ele é registrado como decisão (e na spec, num commit do usuário), ou a tela usa o texto da spec. Os demais rótulos de situação (Pendente, Confirmado, Recusado, Cancelado automaticamente, Encerrado: a viagem já saiu) batem com a spec.

Observação, que não é apontamento: as mensagens genéricas `UNEXPECTED_RECEIVED_LOAD_ERROR_MESSAGE` e `UNEXPECTED_DECISION_ERROR_MESSAGE` também não estão na spec, mas o plano autoriza expressamente "defeito interno vai ao `ErrorHandler` com mensagem genérica e uma ação" (padrão da US02/US03). Por isso não as conto como escopo inflado.
