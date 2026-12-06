# Parecer de Conformidade: Tarefa 4, rodada 2

**Veredito:** APROVADO

A, B e C foram corrigidos como o usuário decidiu, e não há regressão no CA1, CA5, CA7, CA8 e CA10. A suíte inteira passa: `npm run test:ci` deu 18 arquivos e 238 testes, todos verdes, contra 228 na rodada 1. Revisei só as partes da Tarefa 4 em `git diff --cached` (base c1c71b4): `trip.service.ts`, `trip.service.spec.ts` e `trip.model.ts`. A parte de trips-page ficou de fora. Nenhum arquivo foi alterado.

O ponto em aberto do implementador está avaliado mais abaixo. É uma lacuna da spec, não um desvio do texto dela, e vai para a triagem do usuário.

## Decisões da rodada 1

| Decisão | Situação | Onde |
| --- | --- | --- |
| **A**: na nova tentativa, acertar a programação salva com os dados atuais e apagar as viagens que não batem mais (quarto ajuste) | corrigido | `trip.service.ts:469-488` (`reconcileSchedule`: GET das sobras, depois PUT da programação, depois os DELETE das que não batem, nessa ordem e um por vez) e `:210-235` (`sameTrip`/`reconcile`). Uma viagem só "bate" se tiver a mesma saída e os mesmos campos comuns: vagas, veículo, trajeto, rota, ponto e motorista. Se a mesma ocorrência aparece duas vezes, fica uma só. Testes em `trip.service.spec.ts:814` (o PUT leva os dados atuais, com `startDate`/`endDate`/`weeklyDepartureTimes` recalculados) e `:831` (apaga o horário antigo, as vagas, o veículo e a rota que mudaram e a cópia repetida, e cria só o que falta) |
| **B**: nova mensagem quando o desfazer falha, com o texto aprovado | corrigido | `trip.service.ts:52` (`SCHEDULE_PUBLISH_LEFTOVER_MESSAGE`, igual ao texto da tabela da spec), `:187` e `:496-516`. O `undo` deixou de engolir a falha e agora informa `tripsLeft` e `scheduleLeft`. Testes em `trip.service.spec.ts:719` (o texto exato é conferido), `:741` (só a programação sobrou, então vale a mensagem antiga, o que está certo porque ela não aparece na busca) e `:888` (o desfazer de uma nova tentativa também falha) |
| **C**: trocar a asserção `new Set(bodies).size` por `departureAt` distintos | corrigido | `trip.service.spec.ts:648-650` |

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1: uma viagem `scheduled` por dia marcado, por seis meses, todas ligadas à mesma programação | atendido, sem regressão | `trip.service.ts:384-460`; o teste do envio normal continua passando |
| CA5: cada ocorrência é uma viagem separada, com as próprias vagas | atendido; a prova ficou mais forte com C | `trip.service.spec.ts:648-650` |
| CA7: a falha desfaz o que esta tentativa salvou, mostra a mensagem, mantém o id e permite tentar de novo | atendido | `trip.service.ts:449-460`. Se o PUT da nova tentativa falha, nada é apagado nem criado e o id fica guardado (`spec.ts:874`). Defeito interno continua seguindo para o `ErrorHandler` |
| CA7 com a linha nova da tabela, "o desfazer também falhou (sobraram viagens)" | atendido | `trip.service.ts:187-196`, `:509-516` |
| CA8 atualizado: a nova tentativa não duplica, apaga as sobras que não batem, a programação salva passa a ter os dados novos e só ficam as ocorrências atuais | atendido quando a tentativa termina | `trip.service.ts:469-488`; `spec.ts:795`, `:814`, `:831` |
| CA10: a viagem avulsa continua como na US05 | atendido (regressão) | `publishTrip` não mudou (`trip.service.ts:354`); os testes da US05 passam |
| Glossário: `RecurringSchedule` (`startDate`, `endDate`, `weeklyDepartureTimes`) e `recurringScheduleId` | atendido | `trip.service.ts:406-411` |

## Apontamentos

(nenhum)

## O ponto em aberto do implementador (para a triagem; não é apontamento)

**O cenário.** A nova tentativa falha antes de criar qualquer viagem: no PUT da programação (`trip.service.ts:479`) ou num DELETE de uma viagem que não bate mais (`:480-482`). Como `createdTripIds` está vazio, o `undo` devolve `tripsLeft: false` e a tela recebe "Nenhuma viagem foi criada". Mesmo assim, viagens de tentativas anteriores continuam salvas e `scheduled`. Isso inclui as que já não batem com o formulário, se a falha veio no meio dos DELETE.

O mesmo acontece numa variante: a nova tentativa cria algumas viagens, falha e desfaz tudo o que criou, mas as viagens que sobraram de antes continuam lá.

**Comparação com a spec.** O texto é cumprido. A linha nova da tabela e o quarto ajuste só pedem a mensagem nova "quando o próprio desfazer falha". Aqui o desfazer não falhou, então vale a linha genérica "Publicação da programação falhou", com o texto que a própria spec define. O CA8 fala do estado "quando ela for concluída", e uma tentativa que falhou não foi concluída.

**Mesmo assim, é uma lacuna real.** Sobras numa nova tentativa só existem porque um desfazer anterior falhou. Então a pessoa já viu a mensagem "algumas viagens ficaram salvas. Não saia desta tela" e agora vê "Nenhuma viagem foi criada". As duas se contradizem, e a segunda a autoriza a sair da tela. Se ela sair, o id em memória se perde e as sobras ficam publicadas na busca sem ninguém saber. É exatamente o dano que a decisão B quis evitar.

Quando o GET da nova tentativa dá certo, o Service já tem a lista das viagens salvas (`trip.service.ts:475-476`), então saberia dizer que sobraram viagens. Quando o próprio GET falha, ele não sabe.

**O que cabe ao usuário decidir:**
- aceitar como está no MVP, porque é o mesmo resíduo que a seção "Abandono no meio" já aceita, com o `TODO #22`; ou
- ajustar a spec para que a condição da mensagem de sobras seja "sobraram viagens desta programação", e não "o desfazer falhou".

Pela regra 2 das regras da disciplina, esta é a rodada 2. Se o usuário aceitar mudar isso, não existe rodada 3: o fluxo para e escala.

## Arquivos revisados
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/spec.md
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/reviews/tarefa-04-decisoes-r1.md
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/reviews/tarefa-04-codigo-r1.md
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/reviews/tarefa-04-conformidade-r1.md
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.model.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts (só para conferir que a tela guarda o id e mostra `error.message`, nas linhas 716-717)
