---
issue: 7
status: rascunho
---

# US11 — Cancelar pedidos, reservas e viagens

## O problema

Depois da US08, um pedido ou uma reserva só termina quando o motorista recusa, quando
outra reserva do mesmo horário é confirmada ou quando a viagem sai. Se o passageiro
desiste, ou se o motorista não pode mais ir, ninguém tem como desfazer o compromisso:
a vaga continua ocupada, a outra pessoa não fica sabendo e o app não registra quem
desistiu em cima da hora. Sem cancelar, a regra das infrações (RN15) nem tem onde nascer.

## A história

**Como** participante de uma carona, **eu quero** cancelar um compromisso informando
o motivo **para que** eu possa avisar as outras pessoas e liberar a viagem ou a vaga.

Fonte funcional: US11, RN12, RN14, RN15, RN16 e RN19 de `docs/prd.md`. Esta entrega é o
MVP/E2: os dados ficam no json-server, conforme `docs/architecture.md`, e a demonstração
usa só dados fictícios.

### Decisões do entendimento (Gabriel, 2026-12-07)

| Tema                          | Decisão                                                                                                                                                                                                                                                                                         |
| :---------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Avisar a outra pessoa**     | Não há notificação nem e-mail. "Ser notificado" significa ver, em "Minhas viagens", o pedido com a situação de cancelado e o motivo escrito por quem cancelou.                                                                                                                                  |
| **Chat**                      | O chat é da US09 (#13) e ainda não existe. A US11 grava o cancelamento; a US09 usa esse registro para encerrar o chat (RN24).                                                                                                                                                                   |
| **Registro e infração**       | Todo cancelamento vira um registro (`Cancellation`) com quem cancelou, o motivo, o horário e se foi automático. Se for tardio, nasce também uma infração (`Infraction`) e o `infractionCount` da pessoa sobe 1. Aviso de quantas faltam, bloqueio e sequência de recuperação são da US12 (#14). |
| **Cancelamento tardio**       | Feito pela própria pessoa, numa carona confirmada, faltando **menos de 15 minutos** para a saída (RN15). Para o passageiro, "confirmada" é ter reserva confirmada. Para o motorista, é a viagem ter ao menos uma reserva confirmada.                                                            |
| **Onde o passageiro cancela** | Em "Meus pedidos" (`/my-trips`), com o botão "Cancelar" nos pedidos "Pendente" e "Confirmado". Pedido "Aguardando sua confirmação" continua com "Recusar" (US08).                                                                                                                               |
| **Onde o motorista cancela**  | No detalhe da própria viagem (`/trips/:tripId`), com o botão "Cancelar viagem". Para chegar lá, "Minhas viagens" ganha a lista "Viagens que ofereço", com as viagens futuras e agendadas do motorista, cada uma com link para o detalhe.                                                        |
| **Recorrente**                | Na ocorrência de uma programação, a caixa de cancelamento mostra "Apenas hoje". Marcada, cancela só aquela ocorrência (CA4). Desmarcada, cancela ela e todas as ocorrências seguintes da mesma programação (CA5, RN12). A programação em si não é apagada.                                      |
| **Motivo**                    | Pedido numa caixa antes de cancelar. Valem pelo menos 3 palavras, separadas por espaço; espaços a mais não contam como palavra (RN14).                                                                                                                                                          |
| **Depois da saída**           | Não se cancela mais nada: o pedido aparece "Encerrado: a viagem já saiu" (US08) e a conclusão da viagem é da US13 (#12).                                                                                                                                                                        |

### Situações novas de um pedido

Além das situações da US08, um pedido pode ficar:

| Situação vista por quem cancelou | Situação vista pela outra pessoa            | Quando                                                                                                   |
| :------------------------------- | :------------------------------------------ | :------------------------------------------------------------------------------------------------------- |
| "Cancelado por você"             | "Cancelado pelo passageiro: <motivo>"       | O passageiro cancelou o pedido pendente ou a reserva (CA1, CA2)                                          |
| "Cancelado por você"             | "Viagem cancelada pelo motorista: <motivo>" | O motorista cancelou a viagem; vale para todo pedido ainda pendente, aguardando ou confirmado nela (CA3) |

Uma reserva cancelada deixa de ocupar vaga: as vagas disponíveis sobem uma unidade na
busca e no detalhe. Uma viagem cancelada some da busca (RN27, já feito na US07).

### Mensagens exibidas

| Situação                                       | Mensagem                                                                         |
| :--------------------------------------------- | :------------------------------------------------------------------------------- |
| Motivo com menos de 3 palavras                 | `"Informe um motivo com pelo menos três palavras."`                              |
| Pedido pendente cancelado                      | `"Pedido cancelado."`                                                            |
| Reserva cancelada                              | `"Reserva cancelada. O motorista foi avisado."`                                  |
| Viagem cancelada                               | `"Viagem cancelada. Os passageiros foram avisados."`                             |
| Cancelamento tardio (soma-se à mensagem acima) | `"Como faltavam menos de 15 minutos para a saída, foi registrada uma infração."` |
| A viagem já saiu                               | `"Encerrado: a viagem já saiu."`                                                 |
| Já estava cancelado                            | `"Este compromisso já foi cancelado."`                                           |
| Falha ao cancelar                              | `"Não foi possível concluir agora. Verifique sua conexão e tente de novo."`      |
| Nenhuma viagem oferecida                       | `"Você não tem viagens agendadas."`                                              |

## Critérios de aceite

- [ ] **CA1 — Dado** um pedido pendente, **quando** o passageiro informar um motivo com pelo menos três palavras e cancelar, **então** o pedido fica "Cancelado por você" para ele e "Cancelado pelo passageiro: <motivo>" para o motorista, o cancelamento é registrado e nenhuma infração é criada.
- [ ] **CA2 — Dado** uma reserva confirmada, **quando** o passageiro informar um motivo com pelo menos três palavras e cancelar, **então** a reserva é cancelada, a vaga volta a ficar disponível (busca e detalhe) e o motorista vê "Cancelado pelo passageiro: <motivo>" em "Pedidos recebidos".
- [ ] **CA3 — Dado** uma viagem agendada que ainda não saiu, **quando** o motorista informar um motivo com pelo menos três palavras e cancelar, **então** a viagem fica cancelada (some da busca), todo pedido pendente, aguardando ou confirmado nela é cancelado, e cada passageiro vê "Viagem cancelada pelo motorista: <motivo>" em "Meus pedidos".
- [ ] **CA4 — Dado** uma ocorrência de programação recorrente, **quando** o motorista cancelar com "Apenas hoje" marcado, **então** só essa ocorrência é cancelada e as outras continuam agendadas.
- [ ] **CA5 — Dado** uma ocorrência de programação recorrente, **quando** o motorista cancelar sem marcar "Apenas hoje", **então** essa ocorrência e todas as seguintes da mesma programação são canceladas, cada uma com seus pedidos, e as anteriores não mudam.
- [ ] **CA6 — Dado** um motivo com menos de três palavras (vazio, só espaços ou "não vou"), **quando** alguém tentar cancelar, **então** nada é gravado e a caixa mostra "Informe um motivo com pelo menos três palavras.".
- [ ] **CA7 — Dado** que a própria pessoa cancela uma carona confirmada faltando menos de 15 minutos (o passageiro, sua reserva; o motorista, uma viagem com reserva confirmada), **quando** o cancelamento for concluído, **então** é registrada uma infração ligada ao cancelamento, o `infractionCount` dela sobe 1 e a tela avisa. Pedido pendente, ou cancelamento com 15 minutos ou mais, não gera infração.
- [ ] **CA8 — Dado** que o motorista cancela tarde uma viagem com vários passageiros confirmados, **quando** a infração for registrada, **então** ela conta uma só vez para aquela viagem (cancelar "Apenas hoje" ou "todas as seguintes" gera no máximo uma infração por viagem cancelada tarde).
- [ ] **CA9 — Dado** o cancelamento automático da US08 (outra reserva confirmada no mesmo horário), **quando** ele ocorrer, mesmo faltando menos de 15 minutos, **então** fica registrado como automático e nenhuma infração é criada.
- [ ] **CA10 — Dado** que o cancelamento falhou por conexão ou servidor, **quando** a falha ocorrer, **então** a tela informa, o pedido, a reserva ou a viagem continuam como estavam para quem olha e a pessoa pode tentar de novo; a nova tentativa completa o que faltou sem duplicar o registro nem a infração. Enquanto o cancelamento está em andamento, o botão fica desabilitado.
- [ ] **CA11 — Dado** um pedido, reserva ou viagem cuja saída já passou, ou que já foi cancelado, **quando** alguém tentar cancelar, **então** nada é gravado e a tela mostra "Encerrado: a viagem já saiu." ou "Este compromisso já foi cancelado.".

> CA11 não está no PRD como texto: detalha os caminhos tristes do cancelamento.
> O CA9 do PRD também cita expiração e bloqueio: a expiração da US08 só é calculada na
> tela (não grava nada, logo não cria infração) e o bloqueio é da US12 (#14).

## Fora de escopo

- Encerrar o chat do pedido (US09, #13): a US11 só deixa o registro do cancelamento.
- Aviso de infrações, bloqueio, cancelamento automático pelo bloqueio e sequência de recuperação (US12, #14), inclusive zerar a sequência por cancelamento com menos de 30 minutos (RN21).
- Concluir a viagem e confirmar presença (US13, #12).
- Alterar viagem ou programação (US10, #10).
- Notificação por e-mail, push ou em tempo real.
- Desfazer um cancelamento.

## Abandono no meio

Se a pessoa abrir a caixa do motivo e fechar sem confirmar, nada é gravado. Se a conexão
cair durante o cancelamento, a tela informa e permite tentar de novo (CA10). O
json-server não tem transação: o cancelamento grava em sequência o registro, a infração
(se houver), o contador da pessoa e as novas situações do pedido, da reserva e da viagem.
Se um passo falhar, os anteriores ficam gravados; a nova tentativa confere o que já
existe e completa só o que falta, sem criar registro ou infração repetidos. O cancelamento
de uma programação inteira é a mesma coisa repetida para cada ocorrência.

Se a pessoa nunca cancelar, nada muda: vale o que a US08 já faz até a saída.

## Assume que

| Premissa                                                                                                                                                                                                                      | Issue que fecha                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Cancelamentos (`cancellations`) e infrações (`infractions`) ficam no json-server, e o cancelamento são gravações em sequência; na E3 viram tabelas do Supabase e uma única transação no banco. O código recebe `// TODO #22`. | [#22](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/22) |
| O chat do pedido não existe; a US09 usará o registro de cancelamento para encerrá-lo. O código recebe `// TODO #13`.                                                                                                          | [#13](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/13) |
| A infração só é gravada e contada; aviso de quantas faltam, bloqueio e sequência de recuperação ainda não reagem a ela. O código recebe `// TODO #14`.                                                                        | [#14](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/14) |
| A US08 (#4, PR 30) ainda não está na `develop`; esta branch nasce da branch dela e é acertada quando o PR 30 entrar.                                                                                                          | [#4](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/4)   |

Esta história fecha os `// TODO #7` da US08 no `RideService`: "viagem cancelada" passa a
ser `status: 'cancelled'`, gravado por esta história.

## Depende de

- #4 (US08), no PR 30, ainda fora da `develop`.
- #5 (US04), #6 (US05), #8 (US06), #9 (US07) e #11 (US02), já na `develop`.

## Dúvidas em aberto

| #   | Dúvida | Quem responde |
| --- | ------ | ------------- |
