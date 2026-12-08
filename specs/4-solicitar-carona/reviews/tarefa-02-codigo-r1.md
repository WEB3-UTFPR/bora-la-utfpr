# Parecer de Código — Tarefa 2

**Veredito:** APROVADO

Escopo revisado: o diff completo em relação a `aac70fba` (está no índice, ainda sem commit), com 3 arquivos:
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.model.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.spec.ts

São exatamente os arquivos que o plano previa.

Verificação:
- `npx ng test --watch=false`: 37 arquivos e 599 testes passaram.
- `npx ng lint`: "All files pass linting".

## Apontamentos (bloqueiam)
Nenhum.

Pontos conferidos contra docs/architecture.md e .agents/rules/01-angular-strict-rules.md:
- **Camada (§2.1):** o acesso a dados fica todo no `RideService`, em `core/`. Usa `inject()` e `HttpClient`, e as URLs vêm de `API_BASE_URL`. Nenhuma URL de ambiente foi escrita no código.
- **Erros (§2.1, "Respostas e erros"):** falha de HTTP nas três leituras vira `RIDE_FAILED` pelo `toRideFailed`, que já existia. O teste cobre cada passo nas duas listas, com status 500 e 0. Nenhum erro é engolido.
- **Glossário (§5.1):** os nomes estão em inglês e batem com o glossário (`RideRequest`, `tripId`, `passengerId`, `driverId`, `departureAt`, `firstName`). A situação de tela (`RideRequestSituation`) continua separada do status gravado, como o próprio model já documentava.
- **Filtro `campo:in=` do json-server:** confirmei no pacote instalado (json-server 1.0.0-beta.15, `lib/where-operators.js` e `lib/parse-where.js`) que o operador `in` existe e separa os valores por vírgula.
- **CA8 "sem gravar nada":** `situationOf` é uma função pura. Os testes não registram nenhuma requisição de escrita, e o `afterEach` com `httpMock.verify()` garante que nenhuma sobrou.
- **Abstrações:** `summarize` e `idsFilter` são usados pelas duas listas, e `sessionUserId` por três métodos. Nenhum existe para um caso só. A extração de `sessionUserId` mantém o comportamento de `passengerId()` (a mensagem de erro passou de "Pedido" para "Pedidos", sem efeito funcional).
- **Duplicação:** procurei no repo e não encontrei outra busca de primeiro nome por lista de ids, nem outra regra de "expirado".
- **Testes:** verificam o contrato observável, ou seja, as URLs pedidas ao json-server (o contrato do MVP, §5) e o `RideRequestSummary` devolvido. Não dependem de detalhes internos.

## Sugestões (não bloqueiam)
- **Guarda repetida:** `ride.service.ts`, `listMyRequests` repete o teste `requests.length === 0` que `summarize` já faz no início. Daria para tirar um dos dois. O efeito é só uma leitura a mais.
- **Erro sem o formato padrão:** um pedido sem viagem ou sem perfil gera um `Error` comum (`summarize`). Esse erro não é convertido e derruba a lista inteira da pessoa. É uma escolha deliberada e testada ("defeito, não falha de conexão") e segue o precedente de `passengerId()`. Mesmo assim, a tela que consumir essas listas recebe um erro fora do formato de §2.1 (`code`/`message`). Vale a tarefa da tela prever uma mensagem genérica para qualquer erro que não seja `RideServiceError`, para não depender do formato interno.
- **Comentário que promete mais do que faz:** o comentário de `ProfileRecord` diz "o sobrenome e o resto nunca saem daqui". Na prática, `GET /users?id:in=` traz o registro inteiro do perfil ao navegador, incluindo `lastName`, `authUserId` e os contadores. O serviço só repassa `firstName`, então a tela está correta. Mas o comentário dá a entender que existe proteção. Como §2.1 ("Dados públicos e privados") deixa essa proteção para o banco na E3, e o `TODO #22` já registra isso, a sugestão é deixar claro no comentário que no MVP o filtro existe só no Service.

## Observações fora do escopo deste diff
- No json-server 1.0.0-beta.15, `coerceValue` (`lib/parse-where.js`) transforma em número qualquer valor de filtro que pareça número, inclusive nos filtros por igualdade que já existiam (`?passengerId=`). Se algum id no `db.json` for só dígitos (ex.: `"123"`), a comparação com o id gravado como texto pode não casar. Isso vale para todos os Services, não só para este diff. Pode virar uma Issue de manutenção para garantir ids não numéricos nos dados de exemplo.
