# Parecer de Código: Tarefa 10, rodada 1

**Issue:** #4 (US08, solicitar carona)
**Tarefa:** 10, "Do pedido à reserva, ponta a ponta" (`specs/4-solicitar-carona/plan.md`)
**Régua:** `docs/architecture.md`
**Diff revisado:** `git diff --cached HEAD -- apps`. Altera um arquivo só, `apps/web/src/app/app.spec.ts` (+417 / −1).

**Verificações executadas**
- `npx ng test --watch=false --include src/app/app.spec.ts`: 18 de 18 passando
- `npx ng test --watch=false` (suíte inteira): 38 arquivos, 759 de 759 passando
- `npx ng lint`: "All files pass linting."
- `npx prettier --check apps/web/src/app/app.spec.ts`: sem divergência

**Veredito:** APONTAMENTOS

## Apontamentos (bloqueiam)

### A. O erro de "requisição não esperada" do json-server simulado se perde dentro de `until()` e pode deixar a requisição sem resposta sem que o teste perceba
**Onde:** `apps/web/src/app/app.spec.ts:682`, `:701`, `:717`, junto com `:841-846`

**O que acontece:**
- `answerFromDb` primeiro chama `httpMock.match(() => true)`. Isso já tira todas as requisições abertas da lista do `HttpTestingController`.
- Depois, para métodos não previstos (`PUT`, `DELETE`, ou `POST` com id), ela lança `Error('... não é esperado neste caminho')`.
- Essa função quase sempre roda dentro de `until()`, ou seja, dentro de `vi.waitFor`. O `vi.waitFor` trata qualquer exceção como "ainda não deu certo" e tenta de novo.
- Na nova tentativa a requisição não está mais aberta, porque o `match` já a removeu. `serve()` vê zero pendências e a conferência roda de novo.

**Consequências:**
- Se a conferência passar sem a resposta daquela requisição, o teste fica verde. Uma chamada não prevista ficou pendurada, e o `httpMock.verify()` do `afterEach` (`:822`) não a vê mais, porque ela já saiu da lista.
- As requisições que vinham depois da que lançou o erro, no mesmo lote, também saem da lista e ficam sem resposta.
- Se a conferência falhar, quem aparece é a última mensagem de `expect`, por exemplo a URL errada. A causa real ("DELETE ... não é esperado") some.
- O laço de 50 rodadas em `serve()` (`:829`, "O app não parou de fazer requisições") também lança dentro do `waitFor` e é repetido do mesmo jeito.

**Regra violada:** `revisor-codigo.md` ("tratamento de erro que engole a falha silenciosamente"). O teste também deixa de servir de prova do contrato de dados que o `architecture.md` §2.1 ("Respostas e erros", "Componente não fala com o servidor") e o §5 ("o contrato... vive no `db.json`") colocam na camada de Services.

**Prejuízo concreto:** é justamente este teste que protege o fluxo inteiro antes da migração para o Supabase (`// TODO #22`). Quando alguém mudar o `RideService` ou o `TripService` e passar a emitir um método que o simulador não conhece (um `PUT` na nova tentativa, como já existe na US06, ou um `DELETE` para desfazer), o caminho de ponta a ponta pode continuar verde com a gravação nunca respondida. Ou pode falhar com uma mensagem que aponta para o lugar errado.

**Direção (não é a correção):** a falha precisa sobreviver à nova tentativa do `waitFor`. Algumas formas:
- guardar as requisições inesperadas numa lista do `describe` e conferir que ela está vazia no `afterEach` (ou logo depois de cada `until`);
- ou responder com um erro HTTP explícito (por exemplo 405) e registrar a ocorrência, em vez de lançar exceção depois de já ter tirado a requisição do controlador.

## Sugestões (não bloqueiam)

- **Seletores por classe CSS** (`:878` `a.trip-result-link`, `:889` `section.my-trips-section`, `:892` `li.my-trips-card`, `:902` `.my-trips-situation`, `:907` `.trip-detail-item`). O teste de ponta a ponta fica preso a nomes de classe de estilo. Os helpers já concentram os seletores, então uma renomeação mexe num lugar só. Mesmo assim, onde der, prefira o texto visível ou papéis e atributos ARIA (`role`, `aria-label`, o `h2` da seção), como o resto do arquivo já faz com `header nav a`, `main` e `[role="status"]`.
- **Estado inicial gravado direto no store** (`:812`, `TestBed.inject(TripSearchStore).lastSearch.set(...)`). A busca anterior entra pelo sinal interno do store, e não pela tela ou pela chave do `localStorage`. Se o store passar a expor só métodos, ou mudar o formato salvo, o teste quebra por um motivo que não tem a ver com a US08. Uma alternativa é gravar a chave persistida no `localStorage` antes de criar o `App`, ou fazer a primeira busca pelo formulário.
- **Parâmetros de consulta desconhecidos viram igualdade de campo** (`:707-713`). Se o Service passar a usar `_sort`, `_page`, `_embed` ou outro operador do json-server 1.0 (`:ne`, `:gte`...), o simulador devolve lista vazia, sem aviso. Vale lançar ou registrar (do jeito que o apontamento A resolver) para qualquer chave com `_` ou com `:` que não seja `:in`.
- **Tempo limite do `vi.waitFor`** (`:842`). O padrão é de 1 s por `until()`, e cada entrada calcula SHA-256 pelo Web Crypto. Hoje passa com folga (3,9 s para o arquivo), mas numa máquina de CI carregada é o primeiro ponto a ficar instável. Um `{ timeout }` explícito documenta a intenção.
- **Dois relógios no segundo caminho** (`:729` e `:767`). O `RideService` usa `RIDE_CLOCK` (10 minutos antes da saída), enquanto busca e detalhe usam o relógio real (véspera). O comentário em `:728` explica, mas o próprio `it` do CA4/CA5 poderia dizer em uma linha que a busca não depende do relógio dos pedidos. Quem ler daqui a três semanas não precisa redescobrir isso.
- **`answerFromDb` e `FakeDb` ficam soltos no nível do arquivo** (`:673-722`). Por enquanto só este `describe` usa. Se outra história precisar de um caminho de ponta a ponta, é melhor mover para um helper de teste compartilhado do que copiar, mas só quando aparecer o segundo uso.

## Observações fora do escopo deste diff

- `TripService` e as telas de busca e detalhe usam o relógio real, enquanto o `RideService` tem `RIDE_CLOCK`. Por isso os testes de ponta a ponta precisam de datas relativas a "amanhã" e de dois relógios separados. Um relógio injetável comum em `core/` seria candidato a Issue de manutenção.
- O `architecture.md` §6 (mapa de domínios e rotas) ainda não tem linhas para a US08 (`/my-trips`, `RideService`, coleções `rideRequests` e `reservations`). O §5.1 diz que a viagem e o passageiro da reserva "são obtidos pela solicitação de origem", mas o `plan.md` decidiu copiar `tripId` e `passengerId` em `reservations` por limitação do json-server. A decisão é legítima e está no plano, porém o documento de arquitetura precisa registrá-la ao fechar a Issue, para não ficar contraditório.
