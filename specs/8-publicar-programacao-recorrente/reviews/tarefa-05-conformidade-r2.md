# Parecer de Conformidade: Tarefa 5 (rodada 2)

**Veredito:** APROVADO

Considerei só a parte da Tarefa 5 no diff staged (`git diff --cached`, base HEAD c1c71b4): `features/trips/trips-page.ts` (+6), `trips-page.html` (1 linha mudada) e `trips-page.spec.ts` (+8). Rodei `npx ng test --watch=false` em `/home/user/bora-la-utfpr/apps/web`: 18 arquivos e 238 testes, todos passaram. Nenhum arquivo foi alterado.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Decisão D da rodada 1 e quinto ajuste: com uma só viagem, a mensagem é `"Programação publicada: 1 viagem até <DD/MM/AAAA>."` (spec.md:48, 84-85) | atendido | `apps/web/src/app/features/trips/trips-page.ts:116-120` (`scheduleTripsLabel`: `'=1': '1 viagem'`, `other: '# viagens'`), `trips-page.html:7` (`i18nPlural`). Prova em `trips-page.spec.ts:569-575`: confere o texto exato `Programação publicada: 1 viagem até 19/01/2099.` e que `1 viagens` não aparece. |
| CA4 e tabela de mensagens, plural: `"Programação publicada: <N> viagens até <DD/MM/AAAA>."` na busca, já com a primeira ocorrência | atendido, sem regressão | O teste `trips-page.spec.ts:557-567` continua conferindo o texto exato `Programação publicada: 27 viagens até 13/07/2099.` e uma única viagem, "Saída às 07:30". |
| CA4, primeira parte (o visitante encontra a ocorrência pela busca) e busca já preenchida após publicar | atendido na rodada 1; o diff desta rodada não mexe nisso | Testes da rodada 1 continuam passando. |
| A mensagem só aparece para quem chega pela publicação | atendido, sem regressão | `trips-page.spec.ts:577+` continua passando. |
| CA9: sair da tela antes de publicar não cria viagem | atendido na rodada 1; o diff desta rodada não mexe nisso | `trip-form-page.spec.ts` (sem mudança nesta rodada) continua passando. |

## Avaliação
- A correção faz só o que a decisão D aceitou. Não há escopo extra: o rótulo trata apenas `=1` e `other`, e reaproveita o `I18nPluralPipe` que a página já importava (`trips-page.ts:2,61`), no mesmo padrão de `seatsLabel`.
- O teste do singular é forte o bastante. Ele confere a string completa com a data no formato exigido e, além disso, confere que `1 viagens` não aparece.
- Não há caso `=0`. Uma programação publicada tem pelo menos uma ocorrência, e a spec não define mensagem para zero, então isso não é apontamento.

## Apontamentos
Nenhum.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.spec.ts
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/spec.md
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/reviews/tarefa-05-decisoes-r1.md
