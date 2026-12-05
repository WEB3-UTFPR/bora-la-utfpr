# Parecer de Conformidade — Tarefa 7 (rodada 2)

**Veredito:** APROVADO

Revisei o resultado de `git diff 88418c464aebdb6ec830ae5b3ab21d341963a9e7`, que mexe em 7 arquivos. Rodei `npx ng test --watch=false` em `apps/web` e os 13 arquivos de teste passaram, com 115 testes no total. A rodada 1 tinha 100 testes; esta acrescenta 15.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Decisão r1 #1, a sugestão do revisor de código que o usuário aceitou: o `TripDetailPage` lê o `TripSearchStore` e mostra "Voltar para a busca em <local>" (ID15) | atendido | `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts:27` (`inject(TripSearchStore)`) e `:58` (`backLabel` computed); `trip-detail-page.html:2`. Testes em `trip-detail-page.spec.ts` ("should name the remembered place...": o texto exato é "Voltar para a busca em Centro" e o `href` é `/trips`; sem busca lembrada, ou com valor antigo sem nome, o link fica só "Voltar para a busca") |
| O nome do local só entra no store quando a busca é feita | atendido | `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.ts:97-105` (`onSearch` monta o `placeName`, e quem grava é o `runSearch`). O teste "should remember the search, with the chosen place name, once it is submitted" confere o store e o `localStorage` |
| CA9: a busca fica salva no navegador e volta ao reabrir o app; um valor salvo antigo ou com nome inválido continua sendo lido | atendido | `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip-search.store.ts:41-51`. Testes novos: "should save and read back the name...", "should keep reading an old saved search without the place name" e o `it.each` que descarta `placeName` inválido sem perder a busca. Os testes de reabrir, de data passada virar hoje e de valor corrompido continuam passando |
| CA9: abrir o detalhe e voltar deixa o formulário preenchido e refaz a busca | atendido | O teste "should go back to /trips with the results of the search kept in the store (CA9)" (`trip-detail-page.spec.ts:201`) continua igual e passa. O link é achado por `includes('Voltar para a busca')`, então a mudança de texto não o quebra |
| Abandono no meio: busca só preenchida não é salva | atendido | O teste "should not remember a search that was filled but never submitted" continua passando. O store só recebe valor dentro de `runSearch` |
| CA5 / tabela de mensagens: viagem indisponível mostra a mensagem e o link "Voltar para a busca" | atendido | O link do topo continua levando a `/trips` e o texto ainda começa com "Voltar para a busca". O sufixo " em <local>" só aparece quando há busca lembrada |

## Apontamentos

## Observação (não é apontamento)
A tabela "Mensagens exibidas" do `/home/user/bora-la-utfpr/specs/9-encontrar-caronas/spec.md` fixa o texto do link como "Voltar para a busca". Com uma busca lembrada, a tela agora mostra "Voltar para a busca em <local>". Essa mudança foi pedida pelo usuário em `/home/user/bora-la-utfpr/specs/9-encontrar-caronas/reviews/tarefa-07-decisoes-r1.md`, por isso não a tratei como escopo inflado. A spec, porém, não foi atualizada. Se o usuário quiser que a spec, como fonte da verdade, mostre esse texto, cabe a ele editá-la.
