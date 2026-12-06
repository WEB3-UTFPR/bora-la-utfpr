---
issue: 4
status: rascunho
---

# US08 — Solicitar uma carona e receber uma decisão

## O problema

Hoje a pessoa encontra uma carona na busca (US07), mas não tem como pedir a vaga, e
o motorista não tem onde aceitar ou recusar ninguém. As vagas mostradas são sempre as
oferecidas, porque nenhuma reserva existe. Sem pedido e decisão, a carona não sai do
anúncio para a vida real.

## A história

**Como** passageiro, **eu quero** solicitar uma vaga e receber a decisão do
motorista **para que** eu possa confirmar minha participação na viagem.

Fonte funcional: US08, RN03, RN08, RN09, RN10, RN27 e RN28 de `docs/prd.md`. Esta
entrega é o MVP/E2: pedidos e reservas ficam no json-server, conforme
`docs/architecture.md`, e a demonstração usa só dados fictícios.

### Decisões do entendimento (Gabriel, 2026-12-06)

| Tema                      | Decisão                                                                                                                                                                                                                                 |
| :------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Onde pedir**            | O detalhe da viagem (`/trips/:tripId`) ganha o botão "Solicitar carona". Quem não entrou vai para `/auth/sign-in` e depois volta para a viagem. Com e-mail pendente ou conta bloqueada, o botão aparece desligado, com o motivo (RN03). |
| **Onde decidir**          | Tela nova "Minhas viagens" (`/my-trips`), só para quem entrou, com o link no menu. Duas partes: "Pedidos recebidos" (o motorista aceita ou recusa) e "Meus pedidos" (o passageiro acompanha e responde à confirmação de última hora).   |
| **Avisos**                | Não há notificação nem e-mail. "Receber o pedido" e "ser informado" significam ver a situação atualizada ao abrir "Minhas viagens".                                                                                                     |
| **Mesmo horário**         | Viagens com a mesma data e hora de saída (`departureAt` igual).                                                                                                                                                                         |
| **Regra dos 15 minutos**  | Conta no momento do aceite. Faltando mais de 15 minutos, o aceite confirma a reserva. Faltando 15 minutos ou menos, o pedido fica "Aguardando sua confirmação" e o passageiro escolhe "Confirmar" ou "Recusar" (RN10).                  |
| **Lotada ou cancelada**   | Aceite e confirmação são barrados com o motivo quando não há vaga ou a viagem não está mais `scheduled`. Cancelar a viagem é da US11; aqui só se lê a situação.                                                                         |
| **Hora da saída**         | Pedido ainda pendente (inclusive aguardando confirmação) aparece como "Encerrado: a viagem já saiu" e não aceita ação. É calculado ao mostrar a tela, sem tarefa rodando por trás.                                                      |
| **Regras extras**         | O motorista não pode pedir carona na própria viagem. Cada pessoa vê só o primeiro nome da outra.                                                                                                                                        |
| **Placa e cor**           | Aparecem no detalhe da viagem só para o passageiro com reserva confirmada, até a saída (encerrar a viagem é da US13).                                                                                                                   |
| **Vagas na busca**        | Vagas disponíveis = oferecidas − reservas confirmadas. Viagem lotada some da busca (RN27). Fecha o `// TODO #4` do `TripService`.                                                                                                       |
| **Dados de demonstração** | Conta nova `passageiro@demo.boralautfpr.com.br`, senha `demo1234`, confirmada e sem bloqueio, com perfil próprio.                                                                                                                       |

### Situações de um pedido

| Situação                    | Quando                                                             | Ocupa vaga? |
| :-------------------------- | :----------------------------------------------------------------- | :---------- |
| Pendente                    | Logo depois de pedir                                               | Não (RN08)  |
| Aguardando sua confirmação  | O motorista aceitou faltando 15 minutos ou menos                   | Não (RN10)  |
| Confirmado                  | Aceito com mais de 15 minutos, ou o passageiro confirmou a tempo   | Sim         |
| Recusado                    | O motorista recusou, ou o passageiro recusou a confirmação         | Não         |
| Cancelado automaticamente   | Outra reserva do passageiro no mesmo horário foi confirmada (RN09) | Não         |
| Encerrado: a viagem já saiu | Ainda pendente ou aguardando quando chegou a hora da saída         | Não         |

Nenhuma dessas situações gera punição (CA5, CA6, CA8).

### Mensagens exibidas

| Situação                                      | Mensagem                                                                                           |
| :-------------------------------------------- | :------------------------------------------------------------------------------------------------- |
| Pedido enviado                                | `"Pedido enviado. Acompanhe a resposta em Minhas viagens."`                                        |
| E-mail pendente (botão desligado)             | `"Confirme seu e-mail para solicitar caronas."`                                                    |
| Conta bloqueada (botão desligado)             | `"Sua conta está suspensa até <DD/MM/AAAA HH:mm>. Enquanto isso, você só pode consultar viagens."` |
| Já tem pedido ou reserva nesta viagem         | `"Você já tem um pedido ou reserva nesta viagem."`                                                 |
| A viagem é sua                                | `"Esta viagem é sua."`                                                                             |
| Viagem lotada ao aceitar ou confirmar         | `"Não há mais vagas nesta viagem."`                                                                |
| Viagem cancelada ao aceitar ou confirmar      | `"Esta viagem foi cancelada."`                                                                     |
| Viagem já saiu                                | `"Encerrado: a viagem já saiu."`                                                                   |
| Falha ao pedir, aceitar, recusar ou confirmar | `"Não foi possível concluir agora. Verifique sua conexão e tente de novo."`                        |
| Nenhum pedido recebido                        | `"Nenhum pedido recebido nas suas viagens."`                                                       |
| Nenhum pedido feito                           | `"Você ainda não pediu nenhuma carona."`                                                           |

## Critérios de aceite

- [ ] **CA1 — Dado** que tenho e-mail confirmado e não estou bloqueado, **quando** eu tocar em "Solicitar carona" numa viagem disponível que não é minha, **então** o pedido é criado como "Pendente", aparece em "Pedidos recebidos" do motorista e em "Meus pedidos", e as vagas disponíveis da viagem não mudam.
- [ ] **CA2 — Dado** que ainda não tenho reserva confirmada naquele horário, **quando** eu pedir outras viagens com a mesma data e hora de saída, **então** poderei manter vários pedidos pendentes ao mesmo tempo.
- [ ] **CA3 — Dado** que faltam mais de 15 minutos para a saída, **quando** o motorista aceitar meu pedido, **então** ele fica "Confirmado", a reserva é criada e ocupa uma vaga (as vagas disponíveis caem uma unidade na busca e no detalhe).
- [ ] **CA4 — Dado** que faltam 15 minutos ou menos para a saída, **quando** o motorista aceitar, **então** o pedido fica "Aguardando sua confirmação", sem ocupar vaga; se eu confirmar e ainda houver vaga, a reserva é criada e ocupa a vaga, e essa resposta vale como confirmação final de presença (`attendanceConfirmedAt` preenchido), sem outra pergunta.
- [ ] **CA5 — Dado** que uma reserva minha foi confirmada, **quando** a confirmação ocorrer, **então** meus outros pedidos ainda pendentes ou aguardando confirmação para o mesmo horário passam a "Cancelado automaticamente", sem punição.
- [ ] **CA6 — Dado** que o motorista recusou meu pedido ou eu recusei uma confirmação de última hora, **quando** a decisão ocorrer, **então** o pedido passa a "Recusado" e a outra pessoa vê essa situação em "Minhas viagens", sem punição.
- [ ] **CA7 — Dado** que a viagem ficou lotada ou não está mais agendada, **quando** o motorista tentar aceitar ou eu tentar confirmar, **então** o sistema impede, não cria reserva e mostra "Não há mais vagas nesta viagem." ou "Esta viagem foi cancelada.".
- [ ] **CA8 — Dado** um pedido ainda pendente ou aguardando minha confirmação, **quando** chegar o horário de saída, **então** ele aparece como "Encerrado: a viagem já saiu", sem punição, e não aceita mais aceitar, recusar nem confirmar.
- [ ] **CA9 — Dado** que já tenho um pedido ativo (pendente ou aguardando) ou reserva naquela viagem, **quando** eu tentar pedir de novo, **então** o sistema impede a duplicação e mostra "Você já tem um pedido ou reserva nesta viagem.".
- [ ] **CA10 — Dado** que minha reserva foi confirmada, **quando** eu abrir o detalhe da viagem antes da saída, **então** verei a placa completa e a cor do veículo; quem não tem reserva confirmada (visitante, motorista de outra viagem, passageiro pendente) não vê.
- [ ] **CA11 — Dado** que não entrei, estou com e-mail pendente ou estou bloqueado, **quando** eu abrir o detalhe da viagem, **então** quem não entrou é levado a `/auth/sign-in` ao tocar em "Solicitar carona" e volta para a viagem depois de entrar; pendente ou bloqueado veem o botão desligado com o motivo. O motorista não vê o botão na própria viagem.
- [ ] **CA12 — Dado** que uma ação falhou por conexão ou servidor (pedir, aceitar, recusar ou confirmar), **quando** a falha ocorrer, **então** a tela informa o problema, nada muda na viagem e posso tentar de novo; enquanto a ação está em andamento, o botão fica desabilitado.

> CA11 e CA12 não estão no PRD como texto: detalham o CA8 da US07 (adiado para cá)
> e o abandono no meio das ações.

## Fora de escopo

- Conversa entre passageiro e motorista (US09, #13).
- Cancelar pedido, reserva ou viagem por iniciativa da pessoa (US11, #7).
- Avisos, punições e bloqueios aplicados pelo sistema (US12, #14).
- Confirmar presença e encerrar a viagem (US13, #12), exceto a confirmação final de presença do CA4 (RN10).
- Notificação por e-mail, push ou em tempo real.
- Alterar viagem ou programação (US10, #10).

## Abandono no meio

Se a pessoa sair do detalhe sem tocar em "Solicitar carona", nada é criado. Se a
conexão cair durante o pedido, o aceite, a recusa ou a confirmação, a tela informa e
permite tentar de novo (CA12); repetir o pedido não duplica, porque o CA9 confere antes
de criar. O json-server não tem transação: aceitar e confirmar gravam a reserva e
atualizam o pedido em sequência, conferindo as vagas logo antes de gravar; se a segunda
gravação falhar, a tela informa a falha e a nova tentativa acerta o que ficou pela
metade, sem criar reserva repetida.

Se ninguém decidir até a saída, o pedido fica "Encerrado: a viagem já saiu" (CA8). Se o
passageiro não responder à confirmação de última hora, vale o mesmo.

## Assume que

| Premissa                                                                                                                                                                                                                   | Issue que fecha                                              |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Pedidos (`rideRequests`) e reservas (`reservations`) ficam no json-server; na E3, viram tabelas do Supabase com RLS e a checagem de vagas vira uma operação atômica no banco. O código do substituto recebe `// TODO #22`. | [#22](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/22) |
| O encerramento pela hora da saída é calculado na tela, sem gravar a situação; na E3 pode virar uma rotina agendada.                                                                                                        | [#22](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/22) |
| "Viagem cancelada" é qualquer viagem com `status` diferente de `scheduled`; quem cancela é a US11.                                                                                                                         | [#7](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/7)   |
| Placa e cor valem até a saída, porque o encerramento da viagem só nasce na US13.                                                                                                                                           | [#12](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/12) |

## Depende de

- #3 (US01), #11 (US02), #5 (US04), #9 (US07) e #6/#8 (US05/US06), já na `develop`.

## Dúvidas em aberto

| #   | Dúvida | Quem responde |
| --- | ------ | ------------- |
