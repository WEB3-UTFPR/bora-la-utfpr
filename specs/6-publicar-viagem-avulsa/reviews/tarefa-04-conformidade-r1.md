# Parecer de Conformidade — Tarefa 4

**Veredito:** APROVADO

Os testes passam: `cd apps/web && npx ng test --watch=false` rodou 16 arquivos e 161 testes, todos verdes. Isso inclui os 6 testes novos de `route.service.spec.ts` e os 8 do bloco `example route (CA1, CA6)` de `trip-form-page.spec.ts`. Revisei o diff do stage (`git diff --cached`, base b05b5e1) sem alterar nenhum arquivo.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1: "Calcular rota" mostra a rota calculada | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.html:189-199`; `trip-form-page.ts:316-323`; teste `trip-form-page.spec.ts:554` |
| CA1: libera o botão "Publicar" com a rota calculada (e com o formulário válido) | atendido | `trip-form-page.ts:239-242`; testes `trip-form-page.spec.ts:554` e `:620` |
| Tabela "Rota": rota de exemplo é uma linha entre o ponto e o campus, do ponto ao campus na ida e do campus ao ponto na volta | atendido | `apps/web/src/app/core/trips/route.service.ts:50-62`; testes `route.service.spec.ts:51`, `:63`, `:74` |
| Tabela "Rota" e "Abandono no meio": mudar sentido ou ponto anula a rota e bloqueia "Publicar" de novo, inclusive com o cálculo ainda em andamento | atendido | `trip-form-page.ts:282-287` e `:325-330`; testes `trip-form-page.spec.ts:579`, `:589`, `:605` |
| CA6: na falha, mostra a mensagem de rota da tabela ("Não foi possível calcular a rota. Confira o ponto escolhido e tente novamente.") | atendido | `route.service.ts:7-8` e `:56-58`; `trip-form-page.html:200-204`; testes `route.service.spec.ts:88`, `:99` e `trip-form-page.spec.ts:630` |
| CA6: os campos continuam preenchidos | atendido | teste `trip-form-page.spec.ts:630` (`getRawValue()` igual aos valores informados) |
| CA6: dá para tentar de novo ou corrigir o ponto | atendido | o botão continua habilitado e trocar o ponto limpa o erro (`trip-form-page.ts:325-330`); a nova tentativa está provada em `trip-form-page.spec.ts:630` |
| CA6: nada é publicado | atendido | "Publicar" fica desabilitado e não sai nenhum `POST` (`trip-form-page.spec.ts:630`) |
| Fora de escopo: mapa no formulário fica para a E3 | respeitado | a rota aparece como texto (`trip-form-page.html:198`); `// TODO #22` em `route.service.ts:48` |

## Apontamentos

Nenhum.

As três decisões do implementador que você pediu para olhar, comparadas com a spec, não reprovam:
- **Rota mostrada como texto:** a spec só pede "mostra a rota calculada". Ela põe o "mapa no formulário" em Fora de escopo (E3). Mostrar as duas pontas na ordem do sentido cumpre o CA1 sem antecipar a E3.
- **"Calcular rota" desabilitado sem ponto escolhido:** não cria fluxo novo. Sem ponto não há o que calcular, e a mensagem de rota da spec já pressupõe um ponto escolhido. O CA6 ("posso corrigir o ponto ou tentar de novo") continua valendo.
- **Mensagem genérica "Algo deu errado ao calcular a rota. Tente novamente.":** só aparece para defeito interno, que vai para o `ErrorHandler` (`trip-form-page.ts:336-342`). Falha de rede ou HTTP continua mostrando a mensagem da spec. O mesmo padrão já existe na US07 (`trips-page.ts:23-26`), e a revisão `specs/9-encontrar-caronas/reviews/tarefa-04-conformidade-r2.md` o aceitou sem reprovar. Só registro: esse texto não está na tabela "Mensagens exibidas" de `specs/6-publicar-viagem-avulsa/spec.md`, e fica com você decidir se o acrescenta lá.

Também só para registro: corrigir o ponto depois de uma falha (e não depois de um sucesso) não tem teste próprio. O código cobre esse caminho, porque trocar o ponto chama `resetRoute()` e limpa `routeError`, e a nova tentativa está provada em `trip-form-page.spec.ts:630`.
