---
issue: 9
status: rascunho   # rascunho | aprovada
---

# US07 — Encontrar caronas próximas

## O problema

Hoje quem precisa de carona para chegar à UTFPR ou voltar para casa depende de
contatos pessoais para saber quem está fazendo o mesmo trajeto. Mesmo com viagens
cadastradas na plataforma, a pessoa não tem como descobrir quais passam perto de
onde ela embarca (ou desce), em que dia e horário, nem quantas vagas ainda restam.

## A história

**Como** pessoa interessada em caronas, **eu quero** pesquisar viagens por local,
sentido e data **para que** eu possa encontrar uma opção adequada ao meu
deslocamento.

Fonte funcional: US07, RN03, RN18, RN26, RN27 e RN28 de `docs/prd.md`. Entrega do
MVP/E2: dados no `json-server` (`db.json`), rotas de exemplo e mapa com Leaflet +
OpenStreetMap, conforme `docs/architecture.md` §2 e §4.

### Como a tela funciona (decisões desta spec)

| Item | Decisão |
| :--- | :--- |
| **Rotas** | `/` leva a `/trips` (busca, pública). `/trips/:tripId` mostra o detalhe de uma viagem. As duas, e também `/vehicles`, ficam dentro de um **layout comum** (cabeçalho com os links "Caronas" e "Meus veículos") montado com rotas filhas. |
| **Local** | Escolhido em uma lista de **pontos de referência de Guarapuava** (coleção `places` do `db.json`, cada um com nome e coordenadas). Endereço livre fica para a E3. |
| **Sentido** | "Indo para a UTFPR" ou "Voltando da UTFPR". Na ida o local é chamado de "Onde você embarca"; na volta, "Onde você desce" (CA2). |
| **Data** | Um dia do calendário; padrão é hoje. |
| **Proximidade** | Distância em linha reta do local até o ponto mais próximo da rota da viagem. Até 100 m aparece primeiro com o selo "Passa perto de você"; depois as mais distantes, da mais próxima para a mais longe (RN26). |
| **Filtro lembrado** | A última busca feita (local, sentido e data) fica salva no navegador e volta preenchida ao reabrir a tela ou o app. |
| **Mapa** | No detalhe, o trajeto aparece em um mapa que só é carregado quando a pessoa rola até ele, com texto de espera e mensagem caso o mapa não carregue. |

### Mensagens exibidas

| Situação | Mensagem |
| :--- | :--- |
| Busca sem resultado | `"Nenhuma carona encontrada para esse local, sentido e data. Tente outra data ou outro local."` |
| Falha na consulta | `"Não foi possível buscar as caronas agora. Verifique sua conexão e tente novamente."` + botão "Tentar novamente" |
| Viagem não existe ou não está disponível | `"Esta carona não está mais disponível."` + link "Voltar para a busca" |
| Mapa não carregou | `"Não foi possível carregar o mapa. As informações da viagem continuam abaixo."` |

## Critérios de aceite

- [ ] **CA1 — Dado** que sou visitante ou tenho uma conta, **quando** eu abrir o app (rota `/`) e informar local, sentido e data e pesquisar, **então** verei a lista das viagens disponíveis daquele sentido naquele dia, cada uma com origem, destino, horário de saída e vagas disponíveis.
- [ ] **CA2 — Dado** que escolhi o sentido, **quando** eu pesquisar, **então** na ida a proximidade é medida a partir do local de embarque e na volta a partir do local de desembarque, e o rótulo do campo de local muda conforme o sentido ("Onde você embarca" / "Onde você desce").
- [ ] **CA3 — Dado** que existem resultados, **quando** eles forem apresentados, **então** as viagens cuja rota passa a até 100 m do local aparecem primeiro, marcadas com "Passa perto de você", seguidas das mais distantes em ordem crescente de distância.
- [ ] **CA4 — Dado** um resultado, **quando** eu tocar nele, **então** irei para `/trips/<id>` e verei origem, destino, data, horário de saída, vagas disponíveis e o trajeto no mapa, **sem** placa nem cor do veículo (esses campos nem chegam à tela).
- [ ] **CA5 — Dado** que uma viagem está lotada (0 vagas disponíveis), cancelada ou com saída já passada, **quando** eu pesquisar, **então** ela não aparece nos resultados; e se eu abrir o endereço dela direto, verei `"Esta carona não está mais disponível."`.
- [ ] **CA6 — Dado** que não existem viagens correspondentes, **quando** eu pesquisar, **então** verei a mensagem de busca sem resultado e o formulário continua preenchido para eu alterar a busca.
- [ ] **CA7 — Dado** que a consulta falhou (servidor fora do ar ou sem internet), **quando** eu pesquisar ou abrir um detalhe, **então** verei a mensagem de falha com o botão "Tentar novamente", sem perder o que preenchi.
- [ ] **CA9 — Dado** que fiz uma busca, **quando** eu abrir o detalhe e voltar, ou fechar e reabrir o app, **então** o formulário volta preenchido com a minha última busca (local, sentido e data); se a data salva já passou, a data volta como hoje.
- [ ] **CA10 — Dado** que estou no detalhe de uma viagem, **quando** o mapa ainda não foi carregado ou falhar ao carregar, **então** verei o texto de espera ou a mensagem de mapa indisponível, e as demais informações da viagem continuam visíveis.

> O CA8 do PRD (impedir que visitante, e-mail pendente ou bloqueado **solicite** carona)
> não entra aqui: o botão de solicitar nasce na US08 (#4) e a sessão real na US02 (#11).
> Ver "Fora de escopo" e "Assume que".

## Fora de escopo

- Solicitar carona e o bloqueio por perfil (CA8 do PRD) — US08 (#4) e US02 (#11).
- Digitar endereço livre ou usar o GPS do aparelho para o local da busca (E3).
- Cálculo real de rota pelo OpenRouteService — aqui as rotas são as de exemplo do `db.json`.
- Mostrar placa ou cor do veículo (RN28 só libera após reserva confirmada — US08).
- Filtros extras (horário, número de vagas) e paginação.
- Publicar viagens (US05, #6).

## Abandono no meio

Se a pessoa começar a preencher a busca e sair sem pesquisar, nada é salvo: só uma
busca **realizada** vira "filtro lembrado" (CA9). Se a conexão cair durante a
consulta, a tela encerra o carregamento, mantém o formulário e oferece "Tentar
novamente" (CA7). Se a pessoa sair da tela com a consulta em andamento, a resposta
que chegar depois é descartada. Se ela abrir o link de uma viagem que lotou, foi
cancelada ou já saiu, vê a mensagem de indisponível (CA5) em vez de dados velhos.
Se o mapa (parte mais pesada) demorar ou falhar, o resto do detalhe já está na
tela (CA10).

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| Viagens, rotas e pontos de referência vivem no `json-server`; na E3 migram para o Supabase, e a rota passa a ser calculada pelo OpenRouteService. Pontos substitutos com `// TODO #22`. | [#22](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/22) |
| Ainda não existem reservas: vagas disponíveis = vagas oferecidas. Quando a US08 criar reservas, o cálculo desconta as confirmadas. `// TODO #4`. | [#4 — US08](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/4) |

## Depende de

Nada além do que já está na `develop` (US04).

## Dúvidas em aberto

| # | Dúvida | Quem responde |
| --- | --- | --- |
