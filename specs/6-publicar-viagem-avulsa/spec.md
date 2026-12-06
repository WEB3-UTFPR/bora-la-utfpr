---
issue: 6
status: aprovada
---

# US05 — Publicar uma viagem avulsa

## O problema

Quem já faz o trajeto até a UTFPR (ou de volta) com lugares sobrando no carro não
tem hoje um jeito simples de avisar isso a quem precisa. Sem anunciar trajeto,
horário e vagas, ninguém consegue pedir a carona, e as vagas vão vazias.

## A história

**Como** motorista, **eu quero** anunciar uma viagem com trajeto, horário e vagas
**para que** eu possa receber solicitações de carona.

Fonte funcional: US05, RN03, RN05, RN06 e RN07 de `docs/prd.md`. Entrega do
MVP/E2: dados no `json-server` (`db.json`), rota de exemplo e endereço preenchido
pela API pública ViaCEP.

### Como a tela funciona (decisões desta spec)

| Item | Decisão |
| :--- | :--- |
| **Tela** | `/trips/new`, dentro do layout comum criado na US07. O cabeçalho ganha o link "Oferecer carona". |
| **Sentido** | "Indo para a UTFPR" (campus é o destino) ou "Voltando da UTFPR" (campus é a origem). O campus não é editável (RN06). |
| **Endereço de encontro** | A pessoa digita o CEP e o app busca rua, bairro e cidade na **ViaCEP** (`GET https://viacep.com.br/ws/<cep>/json/`). Ela completa com o número/complemento. Se a ViaCEP falhar ou não achar o CEP, dá para digitar o endereço à mão. |
| **Ponto no mapa** | A pessoa escolhe o ponto de referência mais próximo (mesma lista `places` da US07). É ele que dá a posição no mapa, porque a ViaCEP não devolve coordenadas. |
| **Veículo** | Lista só com os veículos da própria pessoa, vindos do mesmo serviço da tela "Meus veículos". Sem veículo, a tela orienta a cadastrar um (link para `/vehicles/new`). |
| **Vagas** | De 1 até a capacidade do veículo escolhido (RN07). Trocar o veículo reajusta o limite. |
| **Rota** | Botão "Calcular rota": no MVP é uma rota de exemplo (linha entre o ponto escolhido e o campus). Publicar só fica liberado com a rota calculada para os dados atuais; mudar sentido ou ponto exige calcular de novo. |
| **Depois de publicar** | Mensagem de sucesso e ida para `/trips/<id>` (detalhe público da US07). |

### Mensagens exibidas

| Situação | Mensagem |
| :--- | :--- |
| Campo obrigatório vazio | `"Informe <o campo>."` (ex.: `"Informe a data da viagem."`) |
| CEP com formato inválido | `"Informe um CEP com 8 números."` |
| CEP não encontrado | `"CEP não encontrado. Confira os números ou preencha o endereço manualmente."` |
| ViaCEP fora do ar | `"Não foi possível consultar o CEP agora. Preencha o endereço manualmente."` |
| Vagas fora do limite | `"As vagas devem ser um número inteiro entre 1 e <capacidade> para este veículo."` |
| Saída no passado | `"A saída precisa ser depois de agora."` |
| Sem veículo | `"Cadastre um veículo antes de oferecer uma carona."` + link |
| Rota não calculada | `"Não foi possível calcular a rota. Confira o ponto escolhido e tente novamente."` |
| Publicação falhou | `"Não foi possível publicar a viagem. Verifique sua conexão e tente novamente."` |
| Pontos de encontro não carregaram (defeito interno) | `"Algo deu errado ao carregar os pontos de encontro. Toque em \"Carregar pontos de novo\" ou recarregue a página."` + botão "Carregar pontos de novo" |
| Consulta do CEP com defeito interno | `"Algo deu errado ao consultar o CEP. Preencha o endereço manualmente."` |
| Cálculo da rota com defeito interno | `"Algo deu errado ao calcular a rota. Escolha o ponto de novo e toque em \"Calcular rota\"."` |
| Publicação com defeito interno | `"Algo deu errado ao publicar a viagem. Confira os dados e toque em \"Publicar\" de novo."` |
| Viagem publicada | `"Viagem publicada!"` (no detalhe `/trips/<id>`) |

## Critérios de aceite

- [ ] **CA1 — Dado** que possuo um veículo cadastrado, **quando** eu informar sentido, endereço de encontro, ponto no mapa, data, horário e vagas e tocar em "Calcular rota", **então** o sistema mostra a rota calculada e libera o botão "Publicar".
- [ ] **CA2 — Dado** que escolhi o sentido, **quando** a viagem for montada, **então** o campus Guarapuava é o destino na ida e a origem na volta, e a pessoa não consegue trocar o campus por outro lugar.
- [ ] **CA3 — Dado** o veículo selecionado, **quando** eu definir as vagas, **então** só são aceitas de 1 até a capacidade desse veículo; trocar para um veículo menor faz o valor acima do novo limite aparecer como erro.
- [ ] **CA4 — Dado** que os dados estão completos e a rota foi calculada, **quando** eu publicar, **então** a viagem é salva com status `scheduled`, sou levado ao detalhe dela, e ela aparece na busca da US07 para qualquer pessoa, inclusive visitante.
- [ ] **CA5 — Dado** que faltam informações, as vagas são inválidas ou a saída está no passado, **quando** eu tentar publicar, **então** cada campo mostra sua mensagem e o botão "Publicar" fica desabilitado.
- [ ] **CA6 — Dado** que não foi possível calcular a rota, **quando** a tentativa falhar, **então** vejo a mensagem de rota, os campos continuam preenchidos, posso corrigir o ponto ou tentar de novo, e nada é publicado.
- [ ] **CA7 — Dado** que a rota foi calculada, **quando** uma falha impedir a publicação, **então** vejo a mensagem de publicação, os campos continuam preenchidos, posso tentar de novo, o botão fica desabilitado enquanto envia (sem clique duplo) e nenhuma viagem incompleta é criada.
- [ ] **CA8 — Dado** que digitei um CEP de 8 números, **quando** a consulta à ViaCEP responder, **então** rua, bairro e cidade são preenchidos; se o CEP não existir ou a ViaCEP falhar, vejo a mensagem correspondente e posso digitar o endereço à mão.
- [ ] **CA9 — Dado** que não tenho nenhum veículo, **quando** eu abrir `/trips/new`, **então** vejo `"Cadastre um veículo antes de oferecer uma carona."` com o link para `/vehicles/new`, e o formulário não aparece.
- [ ] **CA10 — Dado** que comecei a preencher e saí da tela antes de publicar, **quando** a navegação ocorrer, **então** nenhuma viagem é criada.

> CA8 a CA10 não estão no PRD como texto, mas detalham caminhos tristes dos CAs do
> PRD (CA4 da US04, CA5–CA7 da US05) e a consulta de endereço.

## Fora de escopo

- Programação recorrente (US06, #8).
- Verificar e-mail confirmado e bloqueio de verdade: no MVP a pessoa ativa é a de demonstração, já confirmada (US02, #11; US12, #14).
- Cálculo real de rota pelo OpenRouteService e mapa no formulário (E3).
- Editar ou cancelar a viagem depois de publicada (US10, #10; US11, #7).
- Exigir que o CEP seja de Guarapuava.

## Abandono no meio

Se a pessoa sair da tela no meio do preenchimento, nada é enviado (CA10). Se a
ViaCEP cair, o endereço pode ser digitado à mão (CA8). Se o cálculo da rota falhar,
nada é publicado e os campos ficam (CA6). Se a conexão cair no envio, o botão volta
a funcionar, os campos ficam e é possível tentar de novo; durante o envio cliques
repetidos são ignorados (CA7). Se a pessoa mudar sentido ou ponto depois de calcular,
a rota antiga deixa de valer e "Publicar" volta a ficar bloqueado (CA1).

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| Viagens no `json-server` e rota de exemplo no lugar do OpenRouteService; migram na E3. `// TODO #22`. | [#22](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/22) |
| A pessoa ativa é a de demonstração (`user-demo-1`), com e-mail confirmado e sem bloqueio. `// TODO #11`. | [#11 — US02](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/11) |

## Depende de

- #9 (US07): layout comum, coleção `places` e a tela `/trips/:tripId` para onde a pessoa vai depois de publicar.

## Dúvidas em aberto

| # | Dúvida | Quem responde |
| --- | --- | --- |
