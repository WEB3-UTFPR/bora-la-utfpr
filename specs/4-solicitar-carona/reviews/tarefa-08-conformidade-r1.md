# Parecer de Conformidade — Tarefa 8

**Veredito:** APROVADO

Escopo revisado: o diff no índice (`git diff --cached HEAD -- apps`). Ele toca quatro arquivos: `features/my-trips/my-trips-page.ts`, `.html`, `.spec.ts` e `app.spec.ts`. O `app.spec.ts` foi autorizado por Gabriel e está registrado no plano. A mudança nele só responde à nova consulta `rideRequests?passengerId=` e confere o estado vazio de "Meus pedidos" em `/my-trips`. O `styles.css` não mudou: a seção nova usa as classes `my-trips-*` que já existiam.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Decisão "Onde decidir": a seção "Meus pedidos" em `/my-trips`, onde o passageiro acompanha os pedidos e responde à confirmação de última hora | atendido | `my-trips-page.html:59-117`; `my-trips-page.spec.ts:368` |
| CA2 — vários pedidos pendentes no mesmo horário convivem na lista. Na tela, dois "Pendente" em viagens diferentes com o mesmo `departureAt`; a regra no serviço é da Tarefa 1 | atendido | `my-trips-page.spec.ts:368` (os itens `trip-request-1` e `trip-request-2` têm a mesma saída) |
| CA4 — "Aguardando sua confirmação" tem "Confirmar" e "Recusar" só nessa situação. Depois de confirmar aparece "Confirmado", sem botões e sem outra pergunta | atendido | `my-trips-page.html:82-99`; `my-trips-page.spec.ts:411`, `:440` |
| CA5 — "Cancelado automaticamente" aparece com a indicação de que não há punição, e a lista recarregada mostra o outro pedido do mesmo horário cancelado | atendido | `my-trips-page.html:76-80`; `my-trips-page.spec.ts:401`, `:440` |
| CA6 — o passageiro vê "Recusado" quando o motorista recusa, e recusar a confirmação muda o pedido para "Recusado". O lado do motorista já estava na Tarefa 7 | atendido | `my-trips-page.spec.ts:368`, `:461` |
| CA7 — confirmar uma viagem lotada ou cancelada mostra a mensagem da spec e recarrega a situação | atendido | `my-trips-page.ts:202`; `my-trips-page.spec.ts:476` |
| CA8 — "Encerrado: a viagem já saiu" aparece sem ações, e `TRIP_DEPARTED` ao confirmar mostra a mensagem e recarrega | atendido | `my-trips-page.spec.ts:411`, `:476` |
| CA12 — falha de conexão ao responder mostra a mensagem da spec, não recarrega (nada muda) e deixa tentar de novo. Os botões ficam desabilitados durante o envio. Falha ao carregar mostra "Tentar novamente" | atendido | `my-trips-page.ts:177-207`; `my-trips-page.html:100-113`; `my-trips-page.spec.ts:503`, `:538`, `:580` |
| Mensagem "Nenhum pedido feito": `"Você ainda não pediu nenhuma carona."` | atendido | `my-trips-page.html:64`; `my-trips-page.spec.ts:433`; `app.spec.ts:463-465` |
| Regra extra: só o primeiro nome da outra pessoa (o motorista) | atendido | `my-trips-page.html` usa `otherPersonFirstName`; `my-trips-page.spec.ts:368` |
| Plano, decisões técnicas: só erro HTTP ou tempo esgotado vira a mensagem de falha da spec. Defeito interno vai ao `ErrorHandler` com mensagem genérica e uma ação | atendido | `my-trips-page.ts` (`run`, `loadRequests`); `my-trips-page.spec.ts:563`, `:598` |
| Abandono: conexão cai durante a confirmação ou a recusa e a tela informa e permite tentar de novo | atendido | `my-trips-page.spec.ts:538` |
| A ação do passageiro não bloqueia as ações do motorista na mesma página e não interfere nelas (o refactor da Tarefa 7 não regrediu) | atendido | `my-trips-page.spec.ts:522`; os testes da Tarefa 7 (`:118`-`:312`) continuam passando |

Testes e lint:
- `npx ng test --watch=false --include …my-trips-page.spec.ts --include …app.spec.ts`: 44/44 passaram.
- Suíte inteira: 740/740 passaram, em 38 arquivos.
- `npx ng lint`: "All files pass linting."

Observação, sem caráter de apontamento: o texto "Outra reserva sua no mesmo horário foi confirmada. Sem punição." (`my-trips-page.html:77-79`) não está na tabela "Mensagens exibidas". Ainda assim, ele repete a coluna "Quando" da tabela "Situações de um pedido" e o "sem punição" do CA5. O plano da tarefa também pede explicitamente que se prove "os cancelados automaticamente sem punição". Por isso não conta como escopo inflado.

## Apontamentos
