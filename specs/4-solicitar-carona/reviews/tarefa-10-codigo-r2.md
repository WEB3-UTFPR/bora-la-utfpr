# Parecer de Código: Tarefa 10, rodada 2

**Issue:** #4 (US08, solicitar carona)
**Tarefa:** 10, "Do pedido à reserva, ponta a ponta" (`specs/4-solicitar-carona/plan.md`)
**Régua:** `docs/architecture.md`
**Diff revisado:** `git diff --cached HEAD -- apps`. Altera um arquivo só, `apps/web/src/app/app.spec.ts` (+478 / −2).
**O que esta rodada confere:** a correção do apontamento A da rodada 1, aceito em `tarefa-10-decisoes-r1.md` ("registrar as requisições inesperadas numa lista e falhar se ela não estiver vazia"), e se ela criou algum problema novo.

**Verificações executadas**
- `npx ng test --watch=false --include src/app/app.spec.ts`: 20 de 20 passando (eram 18; entraram 2 testes do simulador)
- `npx ng test --watch=false` (suíte inteira): 38 arquivos, 761 de 761 passando
- `npx ng lint`: "All files pass linting."
- `npx prettier --check apps/web/src/app/app.spec.ts`: sem divergência

**Veredito:** APONTAMENTOS

## Como ficou a correção do apontamento A

O que foi pedido está feito, e o caminho que a rodada 1 apontou está fechado:
- `answerFromDb` (`app.spec.ts:683-727`) não lança mais exceção. Quando recusa uma requisição, ela grava a ocorrência em `unexpected` e **responde** com 405 (`:685-688`). Assim a requisição não fica pendurada, e o `httpMock.verify()` do `afterEach` (`:833`) continua valendo.
- O estouro das 50 rodadas de `serve()` também vai para `unexpected` (`:858`). Antes, ele lançava a exceção dentro do `waitFor`.
- `until()` (`:866-876`) confere a lista num `finally`, fora do `vi.waitFor`. Se o `waitFor` estourar o tempo, a causa real substitui a mensagem da conferência, que é o comportamento desejado.
- `onTestFinished(() => failOnUnexpected())` (`:788`) cobre os `serve()` chamados fora de `until()` (`:953`, `:1101`). O registro dentro do `beforeEach` funciona no Vitest 4.1.12: se a chamada fosse inválida ali, os 20 testes falhariam.
- Dois testes provam o próprio simulador (`:996-1025`): o 405 com a mensagem certa, e o estouro de rodadas.

## Apontamentos (bloqueiam)

### B. A correção deixou de recusar `POST` com id: agora ele cria registro sem avisar
**Onde:** `apps/web/src/app/app.spec.ts:695-698` (e o comentário da função em `:679`)

**O que acontece:**
- O primeiro ramo é `if (method === 'POST')`, e ele roda sem olhar o `id` da URL.
- Um `POST http://localhost:3000/rideRequests/rideRequests-1` passa por esse ramo. O simulador ignora o id do caminho, cria um registro novo na coleção `rideRequests` (id `rideRequests-2`) e responde 201 com o objeto.
- Nada vai para `unexpected`. O json-server 1.0 real não aceita `POST` em `/<coleção>/<id>` (devolve 404). Ou seja, o simulador aceita uma chamada que o servidor de verdade recusaria.

**Por que isso parece regressão da correção:**
- O parecer da rodada 1 listou o `POST` com id entre os casos que lançavam erro ("`PUT`, `DELETE`, ou `POST` com id").
- Ele apontou **três** pontos que lançavam (`:682`, `:701`, `:717`). Hoje restam só **dois** pontos de recusa (`:707`, `:723`), e o ramo do `POST` não tem nenhum.
- O comentário novo da função (`:679`) também já descreve o `POST` sem restrição.

**Regra violada:** `revisor-codigo.md` ("tratamento de erro que engole a falha silenciosamente"). É a mesma classe do apontamento A, que o usuário aceitou com a regra "registrar as requisições inesperadas numa lista e falhar". O teste também deixa de provar o contrato de dados que o `architecture.md` §2.1 ("Componente não fala com o servidor", "Respostas e erros") e o §5 ("o contrato... vive no `db.json`") colocam nos Services.

**Prejuízo concreto:** suponha que alguém mude o `RideService` (`confirmReservation`, a nova tentativa de pedido) ou o `MockAuthData` e escreva por engano `post(\`${apiUrl}/rideRequests/${id}\`, ...)` no lugar de `patch`. O caminho de ponta a ponta continua verde: o simulador cria um pedido duplicado e devolve sucesso. No json-server real, a mesma chamada falharia. É exatamente o tipo de regressão que este teste existe para pegar antes da migração `TODO #22`.

**Direção (não é a correção):** mandar o `POST` com `id !== undefined` para `refuse(open, url.href)`, como os outros métodos inesperados. Se quiser, acrescente um caso desse tipo no `describe` do simulador (`:996`).

## Sugestões (não bloqueiam)

- **A mesma falha aparece duas vezes no relatório.** Quando `until()` falha por causa de `unexpected`, a lista não é esvaziada. Por isso o `onTestFinished` (`:788`) lança o mesmo erro de novo, e o Vitest mostra duas mensagens iguais para o mesmo teste. Esvaziar a lista dentro de `failOnUnexpected` (`:839-843`) depois de montar a mensagem resolve isso. Também elimina os `unexpected.length = 0` manuais dos testes do simulador (`:1008`, `:1023`).
- **O teste do estouro depende do número 50 repetido.** `sent <= 50` (`:1016`) repete o limite de `serve()` (`:850`). Se o limite subir, o teste passa a falhar por um motivo que não tem relação com o comportamento. Uma constante compartilhada (`const MAX_ROUNDS = 50`) e `sent <= MAX_ROUNDS` deixam isso explícito. Além disso, hoje um app que faz exatamente 50 requisições em sequência e **para** já é tratado como estouro, porque o laço não confere se ainda sobrou requisição aberta depois da última rodada. É inofensivo neste caminho, mas o nome da mensagem promete outra coisa.
- **Itens da rodada 1 que não foram promovidos continuam valendo:** seletores por classe CSS (`:907`, `:918`, `:921`, `:931`, `:936`), estado inicial gravado direto em `TripSearchStore.lastSearch` (`:823`), parâmetros de consulta desconhecidos (`_sort`, `:ne`...) tratados como igualdade de campo (`:713-718`, que agora poderiam ir para `unexpected` do mesmo jeito), e o tempo limite implícito do `vi.waitFor` (`:868`).

## Observações fora do escopo deste diff

- Continuam as duas observações da rodada 1. A primeira é o relógio injetável comum em `core/`, já que `TripService` e as telas usam o relógio real e o `RideService` usa `RIDE_CLOCK`. A segunda é o `architecture.md` §5.1/§6, que ainda não registra a cópia de `tripId`/`passengerId` em `reservations` nem a rota `/my-trips` da US08. As duas são candidatas a Issue de manutenção ou a atualização do documento ao fechar a Issue.
