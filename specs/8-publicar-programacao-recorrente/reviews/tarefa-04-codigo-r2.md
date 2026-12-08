# Parecer de Código: Tarefa 4 (US06, Issue #8), rodada 2

**Veredito:** COM APONTAMENTOS (1 bloqueia)

Escopo: só as partes da Tarefa 4 no diff staged (`git diff --cached`, base c1c71b4): `apps/web/src/app/core/trips/trip.service.ts`, `trip.service.spec.ts` e `trip.model.ts`. Os arquivos de `trips-page` ficaram de fora, porque são da Tarefa 5.

O que rodei em `apps/web`:
- `npx ng test --watch=false`: 18 arquivos e 238 testes, todos passaram.
- `npx ng lint`: nenhum erro.
- `npx ng build`: gerou o bundle, com o mesmo aviso de orçamento da rodada 1 (513,54 kB contra o limite de 500 kB). O tamanho não mudou.

Nenhum arquivo foi alterado.

## Como as decisões da rodada 1 foram atendidas

- **A (acertar a programação salva):** atendido. A nova tentativa segue em sequência: GET das viagens, PUT da programação, DELETE das viagens que não batem e POST das que faltam (`trip.service.ts:469-489`). A comparação fica em `sameTrip` e `reconcile` (`:198-236`). Cada ocorrência aproveita no máximo uma viagem, e as repetidas saem. Os testes cobrem mudança de horário, de vagas, de veículo, de rota e o caso de viagens repetidas (`trip.service.spec.ts:814-872`). A janela de seis meses passa a ir para o PUT, o que também resolve a sugestão da rodada 1 sobre a janela que andava entre tentativas.
- **B (mensagem quando o desfazer falha):** atendido no caso em que o desfazer desta tentativa falha (`trip.service.ts:187-196`, `:498-517`). O erro do desfazer não é mais trocado por um `false` sem informação. O texto confere com a tabela da spec (`spec.md:46`) e um teste prova isso. Falta o caso do apontamento 1 abaixo.
- **C (asserção que sempre passava):** atendido. O teste agora confere que nenhum `departureAt` se repete (`trip.service.spec.ts:648-650`).

## Apontamentos (bloqueiam)

1. **Numa nova tentativa, o Service sabe que ficaram viagens publicadas e mesmo assim devolve "Nenhuma viagem foi criada".** Locais: `apps/web/src/app/core/trips/trip.service.ts:508` (`tripsLeft: deleted < tripIds.length`), `:451-456`, e os testes que fixam esse comportamento em `trip.service.spec.ts:795-812`, `:874-887` e `:904-915`.
   Regras envolvidas:
   - architecture.md §2.1, "Respostas e erros": o Service normaliza o erro com uma `message` em português, e a tela só mostra essa mensagem. Por isso a mensagem tem de descrever o que aconteceu.
   - Critério do revisor: tratamento de erro que esconde a falha. É o mesmo prejuízo do apontamento 2 da rodada 1, que foi aceito como decisão B.

   Prejuízo concreto: `tripsLeft` só conta as viagens criadas **nesta** tentativa. Só que, com `scheduleId`, já podem existir viagens publicadas de tentativas anteriores. O Service sabe disso, porque acabou de recebê-las no GET. Um cenário que quebra, e que é o caminho normal depois da mensagem nova:
   1. Primeira tentativa: um POST falha e o desfazer também falha. A tela mostra corretamente "algumas viagens ficaram salvas. Não saia desta tela…".
   2. A pessoa toca em "Publicar" de novo, com a conexão ainda instável. Um destes passos falha:
      - um POST, e o desfazer das viagens novas funciona. As viagens antigas que batiam foram mantidas de propósito (o teste em `:795` prova que `trip-old-1` fica);
      - o PUT da programação. Nada é apagado (teste em `:874`, com `trip-old` ainda lá);
      - um DELETE de viagem antiga, ou o próprio GET.
   3. Nos três casos, a mensagem volta a ser "Não foi possível publicar a programação. **Nenhuma viagem foi criada.**…", mas há viagens `scheduled` ligadas à programação e visíveis na busca da US07. A pessoa acredita no texto e sai da tela. O `scheduleId` se perde, e as viagens ficam publicadas sem ninguém saber, que é exatamente o que a decisão B quis evitar.

   Isso confirma o ponto em aberto que o implementador levantou, e o problema é um pouco mais amplo: não acontece só quando o PUT ou um DELETE de viagem antiga falha. Acontece também quando um POST da nova tentativa falha e o desfazer funciona. A spec liga a mensagem nova a "sobraram viagens" (`spec.md:46`, quarto ajuste em `:78-82`). A correção é decisão do usuário. Dois caminhos possíveis:
   - (a) em qualquer falha de uma nova tentativa, devolver a mensagem de sobra sempre que a tentativa não puder garantir que nada ficou publicado: GET falhou, ou o GET trouxe viagens que não foram todas apagadas;
   - (b) mais simples e conservador: com `scheduleId` informado, sempre usar a mensagem de sobra.

   Os três testes citados afirmam hoje a mensagem antiga e teriam de mudar junto.

## Sugestões (não bloqueiam)

- **A lista `COMMON_FIELD_KEYS` não acompanha o tipo** (`trip.service.ts:198-207`). Ela é tipada como `(keyof TripCommonFields)[]`, o que impede chave errada, mas não avisa se faltar uma chave. Se alguém acrescentar um campo a `TripCommonFields` e esquecer da lista, `sameTrip` passa a manter viagens antigas com o valor velho desse campo, sem nenhum erro de compilação. Hoje as oito chaves estão completas. Uma forma de travar isso no compilador seria declarar um objeto `Record<keyof TripCommonFields, true>` e derivar a lista dele com `Object.keys`.
- **A comparação com `JSON.stringify` depende da ordem das chaves** (`trip.service.ts:213`). Hoje funciona, porque o json-server devolve as chaves na ordem gravada pelo próprio app, e `origin`, `destination` e `meetingAddress` são strings. O risco está em `route` ou em um campo-objeto futuro vindo de outra fonte, como o `jsonb` do Supabase, que reordena as chaves. Aí nenhuma viagem bateria, e todas seriam apagadas e recriadas, sem duplicar, mas com escritas desnecessárias. O `TODO #22` troca esse caminho por RPC na E3, então basta um comentário dizendo que a comparação vale para o formato do json-server.
- **`sameTrip` não confere o `status`** (`trip.service.ts:210-215`). Uma viagem antiga com `status` diferente de `scheduled` contaria como já existente, e a ocorrência não seria recriada. Hoje nenhum fluxo cancela viagens (a US11 ainda não existe), então é só registro.
- **O erro HTTP do DELETE no desfazer continua sem log** (`trip.service.ts:515-516`). A falha agora muda a mensagem, o que atende à decisão B. O erro original ainda não chega ao `ErrorHandler`. É aceitável no MVP.

## Observações fora do escopo deste diff (para o usuário ou para a conformidade)

- **A nova tentativa apaga viagens que podem já ter solicitação.** As viagens que sobram ficam `scheduled` e aparecem na busca. Entre uma tentativa e outra, um passageiro pode solicitar uma vaga. Se a pessoa mudou o formulário, a nova tentativa apaga essa viagem e deixa a `RideRequest` órfã. A spec aceitou apagar no CA8. Quem pode reavaliar é o revisor de conformidade, ou isso vira Issue na US08 ou na E3 (`TODO #22`).
- Continuam valendo as observações da rodada 1: o contrato `scheduleId`/`Occurrence.id` em `recurrence.ts` virou código morto, e o bundle inicial passa o orçamento (513,54 kB contra 500 kB). As duas são candidatas a Issue de manutenção.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.model.ts
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/spec.md
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/reviews/tarefa-04-decisoes-r1.md
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/reviews/tarefa-04-codigo-r1.md
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/reviews/tarefa-04-conformidade-r1.md
- /home/user/bora-la-utfpr/docs/architecture.md

Lembrete de processo: esta é a rodada 2. Se o usuário aceitar o apontamento 1, a regra 2 da constituição manda parar e escalar ("Estourei o limite de 2 rodadas de revisão"). Não existe rodada 3.
