# Parecer de Conformidade — Tarefa 10 (rodada 2)

**Veredito:** APROVADO

**Insumos:** spec `specs/4-solicitar-carona/spec.md` (status: aprovada); Tarefa 10 de `specs/4-solicitar-carona/plan.md`; pareceres `tarefa-10-conformidade-r1.md` e `tarefa-10-codigo-r1.md`; decisões `tarefa-10-decisoes-r1.md`, em que o apontamento A do parecer de código foi aceito. Diff: `git diff --cached HEAD -- apps`. Só um arquivo mudou, `apps/web/src/app/app.spec.ts` (+478 / −2).

**O que rodei:**
- `npx ng test --watch=false --include src/app/app.spec.ts`: 20 de 20 passam. Na rodada 1 eram 18; os 2 a mais são os testes novos do simulador.
- `npx ng test --watch=false`, a suíte inteira: 38 arquivos, 761 de 761 passam. Na rodada 1 eram 759; a diferença são os mesmos 2 testes.
- `npx ng lint`: "All files pass linting."

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1: o pedido nasce "Pendente" e aparece em "Meus pedidos" e em "Pedidos recebidos" do motorista. As vagas não mudam. | atendido | `apps/web/src/app/app.spec.ts:1048-1051`: um único pedido `pending` de `user-bia` e nenhuma reserva. "Pendente" aparece nas duas listas. A busca continua mostrando "3 vagas disponíveis" depois do pedido (`:1060`). |
| CA1 e a regra "cada pessoa vê só o primeiro nome da outra", conferidos pela tela | atendido | O passageiro vê "Ana". O motorista vê "Bia" e não vê "Lima" (`app.spec.ts:1065`). |
| CA3: o aceite com mais de 15 minutos deixa o pedido "Confirmado" e cria a reserva. As vagas caem uma unidade na busca e no detalhe. | atendido | `app.spec.ts:1071-1076`: uma reserva `confirmed` com `attendanceConfirmedAt: null`. A busca mostra "2 vagas disponíveis" (`:1080`, `:1087`) e o detalhe também (`:1091`). |
| CA10: o passageiro confirmado vê a placa completa e a cor antes da saída | atendido | `app.spec.ts:1089-1090`: placa `ABC1D23` e cor `Prata`. Antes do pedido, a placa não aparece (`:1041`). |
| CA4: o aceite com 15 minutos ou menos deixa o pedido "Aguardando sua confirmação" sem ocupar vaga. A confirmação do passageiro cria a reserva com `attendanceConfirmedAt`. | atendido | `app.spec.ts:1115-1119`: o pedido fica aguardando, sem reserva, e a busca continua com 3 vagas. Em `:1125-1141`: depois de "Confirmar", o pedido fica "Confirmado", a reserva tem `attendanceConfirmedAt` igual ao relógio dos pedidos (`:1136`) e a busca mostra 2 vagas (`:1141`). |
| CA5: o outro pedido do mesmo horário vira "Cancelado automaticamente", sem punição | atendido | `app.spec.ts:1129-1130`. A outra viagem continua com todas as vagas (`:1142`). |
| CA2: pedidos pendentes no mesmo horário convivem | atendido | `app.spec.ts:1103-1105` junto com as verificações de "Pendente" nas duas viagens, antes da decisão. |
| Plano, Tarefa 10: só `app.spec.ts` foi alterado | atendido | `git diff --cached HEAD --stat -- apps` mostra só `apps/web/src/app/app.spec.ts`. |
| Correção do apontamento A aceito: as requisições inesperadas vão para uma lista, e o teste falha se a lista não estiver vazia | atendido | Lista `unexpected` registrada em `answerFromDb` (`app.spec.ts:683-686`, que responde 405) e em `serve()` quando as rodadas estouram (`:858`). Ela é conferida no `finally` de `until()` (`:866-875`) e em `onTestFinished` (`:788`, `failOnUnexpected` em `:839`). |
| Os testes rodam | atendido | 20 de 20 no arquivo e 761 de 761 na suíte; o lint não aponta nada. |

## Sem regressão
Comparei os dois caminhos de ponta a ponta (`:1027` e `:1094`) com a versão da rodada 1. Os passos e as asserções são os mesmos; só os números de linha mudaram, por causa dos helpers e testes acrescentados antes deles. Nenhuma asserção foi afrouxada ou retirada. O código de produção não foi tocado.

## Escopo da correção
- A correção segue o que o usuário aceitou em `tarefa-10-decisoes-r1.md`: registrar as requisições inesperadas numa lista e falhar se ela não estiver vazia. O 405 em vez da exceção é uma das direções que o próprio parecer de código indicou. Serve para não deixar a requisição sem resposta depois de ela já ter saído do controlador.
- Os dois testes novos em `describe('o json-server simulado não engole requisições inesperadas')` (`app.spec.ts:996-1025`) testam apenas o simulador de teste. Eles provam que a correção funciona: um método inesperado falha com a causa real, e um app que não para de fazer requisições também falha. Nenhum comportamento de produção entra, e eles ficam no único arquivo previsto pelo plano. Por isso não contam como escopo inflado.
- As sugestões que o usuário não aceitou (seletores por classe, estado inicial no store, parâmetros desconhecidos, tempo limite do `waitFor`, dois relógios, helpers no nível do arquivo) não foram implementadas. É o esperado.

Observação, não apontamento: os dois testes novos zeram `unexpected` no final (`unexpected.length = 0`) para o `onTestFinished` não reprovar a falha que eles provocaram de propósito. É coerente com o objetivo deles e não afeta os caminhos da spec.

## Apontamentos
