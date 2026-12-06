---
issue: 8
status: aprovada
---

# US06 — Publicar uma programação recorrente

## O problema

Quem vai e volta da UTFPR nos mesmos dias toda semana precisa, hoje, anunciar cada
viagem uma por uma na tela da US05. Em seis meses são dezenas de cadastros
repetidos, e quem cansa de repetir deixa de anunciar, então as vagas vão vazias.

## A história

**Como** motorista, **eu quero** programar viagens que se repetem durante a semana
**para que** eu possa oferecer caronas na minha rotina sem cadastrar cada ocorrência
manualmente.

Fonte funcional: US06, RN06, RN07 e RN11 de `docs/prd.md`. Entrega do MVP/E2:
dados no `json-server` (`db.json`), rota de exemplo e endereço pela ViaCEP, como
na US05.

### Como a tela funciona (decisões desta spec)

| Item | Decisão |
| :--- | :--- |
| **Tela** | A mesma `/trips/new` da US05. No topo, a escolha "Viagem Avulsa" (padrão, comportamento da US05) ou "Recorrente (Semestre)", como no protótipo do Stitch. Sentido, CEP, endereço, ponto, rota, veículo e vagas continuam iguais. |
| **Data inicial** | Com "Recorrente (Semestre)", o campo de data vira "Começa em". Não pode ser antes de hoje. Abaixo dos dias aparece o aviso "Válido até <DD/MM/AAAA>" com a data da última ocorrência. |
| **Dias e horários** | A pessoa marca os dias da semana (segunda a sábado, como no protótipo). Por padrão um único horário vale para todos os dias marcados (CA3). A opção "Horário diferente por dia" mostra um campo de horário para cada dia marcado (CA2). |
| **Ocorrências** | Uma viagem para cada dia marcado, de "Começa em" até seis meses depois da primeira viagem (RN11). Cada ocorrência é uma viagem própria, com status `scheduled`, as suas próprias vagas e o vínculo `recurringScheduleId`. Ocorrências cujo horário já passou não são criadas. |
| **Sem duplicar (CA8)** | Cada ocorrência é identificada pela programação e pela sua data e hora de saída. Repetir o envio da mesma programação, sem sair da tela, nunca cria a mesma viagem duas vezes. |
| **Tudo ou nada (CA7)** | No MVP o `json-server` salva uma viagem por vez. Se uma falhar no meio, o app desfaz as que já salvou e mostra a mensagem de publicação, com os campos preenchidos. O "tudo ou nada" garantido pelo banco fica para a E3 (Supabase), `// TODO #22`. |
| **Depois de publicar** | Mensagem `"Programação publicada: <N> viagens até <DD/MM/AAAA>."` e ida para a busca da US07 (`/trips`), já preenchida com o ponto, o sentido e a data da primeira ocorrência, mostrando essa viagem. |

### Mensagens exibidas

As mensagens da US05 continuam valendo para os campos em comum. Novas:

| Situação | Mensagem |
| :--- | :--- |
| Nenhum dia marcado | `"Escolha pelo menos um dia da semana."` |
| Horário vazio (único ou de um dia) | `"Informe o horário de saída."` / `"Informe o horário de <dia>."` |
| "Começa em" no passado | `"A programação precisa começar hoje ou depois."` |
| Publicação da programação falhou | `"Não foi possível publicar a programação. Nenhuma viagem foi criada. Verifique sua conexão e toque em \"Publicar\" de novo."` |
| Publicação falhou e o desfazer também falhou (sobraram viagens) | `"Não foi possível publicar a programação, e algumas viagens ficaram salvas. Não saia desta tela: verifique sua conexão e toque em \"Publicar\" de novo para concluir sem duplicar."` |
| Publicação com defeito interno | `"Algo deu errado ao publicar a programação. Confira os dados e toque em \"Publicar\" de novo."` |
| Programação publicada | `"Programação publicada: <N> viagens até <DD/MM/AAAA>."` (na busca); com uma só, `"Programação publicada: 1 viagem até <DD/MM/AAAA>."` |

## Critérios de aceite

- [ ] **CA1 — Dado** que tenho veículo e escolhi "Recorrente (Semestre)", **quando** eu informar trajeto, veículo, vagas, "Começa em", dias da semana e horários, calcular a rota e publicar, **então** o sistema cria uma viagem `scheduled` para cada dia marcado, da primeira ocorrência até seis meses depois dela, todas ligadas à mesma programação.
- [ ] **CA2 — Dado** que escolhi "Horário diferente por dia", **quando** eu informar um horário para cada dia marcado, **então** cada ocorrência sai no horário do seu dia.
- [ ] **CA3 — Dado** que uso um horário único, **quando** eu publicar, **então** todas as ocorrências dos dias marcados saem nesse horário.
- [ ] **CA4 — Dado** que a programação foi publicada, **quando** qualquer pessoa, inclusive visitante, buscar na US07 pelo ponto, sentido e data de uma ocorrência, **então** encontra a viagem nessa data e horário; e logo após publicar eu vejo a mensagem de sucesso na busca já mostrando a primeira ocorrência.
- [ ] **CA5 — Dado** que a programação gerou várias ocorrências, **quando** eu olhar as viagens criadas, **então** cada ocorrência é uma viagem separada, com as suas próprias vagas, e mudar as vagas de uma não muda as outras. (A prova com passageiro aceito fica para a US08.)
- [ ] **CA6 — Dado** que falta dia, horário, "Começa em" ou outra informação obrigatória, ou "Começa em" está no passado, **quando** eu tentar publicar, **então** cada problema mostra sua mensagem e "Publicar" fica desabilitado.
- [ ] **CA7 — Dado** uma programação válida, **quando** uma falha impedir salvar todas as ocorrências, **então** nenhuma viagem dessa programação fica publicada, vejo a mensagem de publicação, os campos continuam preenchidos, posso tentar de novo e o botão fica desabilitado enquanto envia.
- [ ] **CA8 — Dado** que estou repetindo a publicação da mesma programação depois de uma falha, **quando** ela for concluída, **então** cada ocorrência existe uma única vez, sem viagens duplicadas; se eu mudei dias, horários, vagas, veículo ou trajeto antes de tentar de novo, as viagens que sobraram e não batem mais são apagadas, a programação salva passa a ter os dados novos e só ficam as ocorrências da programação atual.
- [ ] **CA9 — Dado** que comecei a preencher a programação e saí da tela antes de publicar, **quando** a navegação ocorrer, **então** nenhuma viagem é criada.
- [ ] **CA10 — Dado** que escolhi "Viagem Avulsa", **quando** eu usar a tela, **então** ela funciona exatamente como na US05 (os testes da US05 continuam passando).

> CA9 e CA10 não estão no PRD como texto: detalham o abandono e garantem que a US05
> não quebra.
>
> Ajuste depois da aprovação, escolhido por Gabriel em 2026-12-06 para seguir o
> protótipo do Stitch: nomes "Viagem Avulsa" / "Recorrente (Semestre)", dias de
> segunda a sábado e o aviso "Válido até <DD/MM/AAAA>".
>
> Segundo ajuste, escolhido por Gabriel em 2026-12-06: sai a regra "Nenhuma viagem
> cai depois de agora", porque com seis meses de viagens sempre há uma no futuro. Se o
> horário de hoje já passou, a programação começa na semana seguinte, sem erro.
>
> Terceiro ajuste, escolhido por Gabriel em 2026-12-06: o json-server do MVP troca o id
> enviado por um aleatório, então o "sem duplicar" compara as viagens pela data e hora
> de saída dentro da mesma programação, em vez de um identificador fixo.
>
> Quarto ajuste, escolhido por Gabriel em 2026-12-06 na triagem da Tarefa 4: a nova
> tentativa acerta a programação já salva com os dados atuais do formulário, apaga as
> viagens que sobraram e não batem mais, e cria só as que faltam (CA8). Quando o próprio
> desfazer falha, a mensagem não diz mais "Nenhuma viagem foi criada": avisa que
> sobraram viagens e pede para tentar de novo sem sair da tela.
>
> Quinto ajuste, escolhido por Gabriel em 2026-12-06 na triagem da Tarefa 5: a mensagem
> de sucesso usa o singular quando a programação tem uma só viagem.
>
> Sexto ajuste, escolhido por Gabriel em 2026-12-06 na auditoria final: o texto de
> "Abandono no meio" passa a dizer que, no MVP, quem fecha a aba ou sai da tela no meio
> do envio pode deixar viagens publicadas que uma nova publicação não reconhece; a
> correção fica para a chamada atômica da E3 (`// TODO #22`).

## Fora de escopo

- Viagens recorrentes no domingo (o protótipo oferece de segunda a sábado).
- Reserva, vaga ocupada por passageiro aceito e o teste completo do CA5 do PRD (US08, #4).
- Alterar ou cancelar a programação ou uma ocorrência, "Apenas hoje" (US10, #10; US11, #7; RN12).
- Feriados, recessos e calendário acadêmico.
- Uma tela para listar as minhas programações.
- "Tudo ou nada" garantido pelo banco e cálculo real de rota (E3, #22).
- Verificar e-mail confirmado e bloqueio de verdade (US02, #11; US12, #14).

## Abandono no meio

Se a pessoa sair da tela antes de publicar, nada é enviado (CA9). Se a conexão cair
no meio do envio das ocorrências, o app desfaz as que já foram salvas, mostra a
mensagem e mantém os campos, e o botão volta a funcionar (CA7). Se a pessoa fechar a
aba ou sair da tela no meio do envio, algumas ocorrências podem ficar salvas e
publicadas no MVP, e uma nova publicação não as reconhece (o "sem duplicar" do CA8 vale
só para quem tenta de novo sem sair da tela); na E3 o banco garante o "tudo ou nada"
(`// TODO #22`). Se mudar sentido ou ponto depois de calcular a rota, a rota antiga
deixa de valer, como na US05.

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| Viagens e programações no `json-server`, rota de exemplo e "tudo ou nada" feito pelo app (desfazendo o que salvou); migram na E3. `// TODO #22`. | [#22](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/22) |
| A pessoa ativa é a de demonstração (`user-demo-1`), com e-mail confirmado e sem bloqueio. `// TODO #11`. | [#11 — US02](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/11) |

## Depende de

- #6 (US05): a tela `/trips/new`, `RouteService`, `AddressService` e `TripService.publishTrip`.
- #9 (US07): a busca `/trips` onde as ocorrências aparecem.

## Dúvidas em aberto

| # | Dúvida | Quem responde |
| --- | --- | --- |
