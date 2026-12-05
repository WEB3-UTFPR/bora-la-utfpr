# Parecer de Conformidade — Tarefa 1

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Decisão "Rotas": `/` leva a `/trips` (passo técnico para o CA1) | atendido | `apps/web/src/app/app.routes.ts:8-12`; teste `apps/web/src/app/app.spec.ts:30-44` (`expect(router.url).toBe('/trips')`) |
| Decisão "Rotas": layout comum com cabeçalho e os links "Caronas" e "Meus veículos", montado com rotas filhas | atendido | `apps/web/src/app/layout/app-shell.html:1-9`, `apps/web/src/app/layout/app-shell.ts`, `apps/web/src/app/app.routes.ts:5-24`; o teste confere o texto e o `href` dos dois links (`/trips`, `/vehicles`) |
| `/vehicles` fica dentro do mesmo layout | atendido | `apps/web/src/app/app.routes.ts:17-21`; teste `apps/web/src/app/app.spec.ts:46-61` (cabeçalho e h1 "Meus veículos") |
| `/trips` carrega a tela de busca de forma lazy, sem lógica de busca (essa fica para a Tarefa 2) | atendido | `apps/web/src/app/features/trips/trips.routes.ts`, `apps/web/src/app/features/trips/trips-page.ts`, `apps/web/src/app/features/trips/trips-page.html` |
| CA1 a CA10 (comportamento da busca e do detalhe) | ficam para outras tarefas | Tarefas 2 a 7 do plan.md |

## Apontamentos

Nenhum apontamento.

Observações (não reprovam):
- Testes: `npx ng test --watch=false` passou com 5 arquivos e 35 testes. Os dois testes novos provam o que dizem provar: conferem a URL final, o texto e o `href` dos links do cabeçalho e o conteúdo que aparece dentro do layout. Não testam mock.
- Sobre escopo: a tela de busca por enquanto só tem o título "Encontrar caronas". É o mínimo que o teste da tarefa pede para provar a rota. Não há comportamento além do que a spec pede.
- Glossário: os nomes no código (`trips`, `TripsPage`, `tripsRoutes`) seguem `Trip` (`docs/architecture.md` §5.1). Os textos da interface estão em português, como a spec pede.
- Os arquivos alterados são os oito previstos no plano. O `app.spec.ts` também mudou um teste que já existia (inclui `detectChanges` e `whenStable` antes do `expectOne`). Essa mudança é necessária porque agora a rota de veículos carrega dentro do layout. Ela não muda o que o teste verifica.
