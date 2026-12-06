# Parecer de Conformidade — Tarefa 4 (rodada 2)

**Veredito:** APROVADO

Revisei o diff do stage (`git diff --cached`, base 5b4ed76) e não alterei nenhum arquivo. Rodei `cd apps/web && npx ng test --watch=false`: 16 arquivos e 182 testes, todos verdes.

## Critérios verificados
| Critério (da spec / decisão aceita) | Situação | Onde |
| --- | --- | --- |
| Decisão 1 / spec:51: defeito interno no cálculo da rota mostra `Algo deu errado ao calcular a rota. Escolha o ponto de novo e toque em "Calcular rota".`, um texto com uma ação pequena, sem o "tente novamente" vago | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:53-54`, `:431`; teste `trip-form-page.spec.ts:787-809`. Antes a asserção só exigia que houvesse um `role="alert"`; agora exige o texto `UNEXPECTED_ROUTE_ERROR_MESSAGE`. O teste `:811` confere o texto exato |
| CA6: no defeito, "Publicar" fica desabilitado e "Calcular rota" fica disponível para tentar de novo | atendido | mesmo teste, `trip-form-page.spec.ts:787-809` |
| CA1 e CA6 (mensagem da spec:47 para falha de rota) | atendido (sem regressão) | testes de r1 continuam verdes |

Observação, não é apontamento: `apps/web/src/app/core/trips/route.service.spec.ts:112-124` também mudou. O defeito agora é injetado no `HttpClient.get`, e não mais por `flush(null)`. A asserção ficou mais forte (`toBe(defect)` em vez de `toBeDefined()`). A decisão da T4 não pedia essa mudança, mas ela aplica ao mesmo tipo de teste o critério das decisões T3#2 e T5#2 e não muda nenhum comportamento. Só registro para a triagem saber que ela está no diff.

## Apontamentos

