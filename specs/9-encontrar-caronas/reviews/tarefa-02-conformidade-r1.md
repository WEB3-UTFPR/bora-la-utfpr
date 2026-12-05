# Parecer de Conformidade — Tarefa 2

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1: busca por local, sentido e data (data padrão hoje) mostra as viagens disponíveis daquele sentido naquele dia | atendido | `apps/web/src/app/core/trips/trip.service.ts:51-70`, `apps/web/src/app/features/trips/trips-page.ts:15-34`; teste em `trip.service.spec.ts:63-98`, `trips-page.spec.ts:37-48` |
| CA1: cada resultado mostra origem, destino, horário de saída e vagas disponíveis | atendido | `apps/web/src/app/features/trips/trips-page.html:12-24`; teste em `trips-page.spec.ts:50-121` (confere texto renderizado, incluindo "1 vaga" no singular) |
| CA1: rota `/` acessível para visitante e leva à busca | atendido (rota vem da T1; o ajuste de teste só atende o novo GET `/places`) | `apps/web/src/app/app.spec.ts:37-39` |
| CA5 (na busca): lotada (0 vagas), cancelada ou com saída passada não aparece | atendido | `trip.service.ts:60-66`; teste com relógio fixo em `trip.service.spec.ts:63-98` (lotada, cancelada, passada no mesmo dia, outro dia, sentido errado) e `trips-page.spec.ts:118` |
| RN28 / plano: `PublicTrip` não expõe `vehicleId`, placa nem cor | atendido | `trip.service.ts:27-38`, `trip.model.ts:10-19`; teste com `toEqual` exato em `trip.service.spec.ts:100-127` |
| Plano ID12: ligação de mão dupla com `model()` no formulário | atendido | `trip-search-form.ts:27-29, 45-58`; teste nos dois sentidos em `trip-search-form.spec.ts:45-80` |
| Contrato do `db.json` (coleção `places`; `trips` ganha `direction` e `route`; seeds de lotada, cancelada, passada e volta) | atendido | `db.json` (trip-1 a trip-6, `places`) |
| CA2, CA3 (rótulo pelo sentido, proximidade e selo) | fora desta tarefa (T3) | — |
| CA6, CA7 e descarte da resposta ao sair da tela (abandono) | fora desta tarefa (T4) | — |
| CA4, CA5 pelo link direto, CA10 | fora desta tarefa (T5/T6) | — |
| CA9 e "nada é salvo sem pesquisar" (abandono) | fora desta tarefa (T7) | — |

Testes: `npx ng test --watch=false`, 8 arquivos e 46 testes, todos passando.

## Apontamentos

