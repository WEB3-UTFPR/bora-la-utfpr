# Parecer de Conformidade — Tarefa 6 (rodada 2)

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA10: texto de espera enquanto o mapa não carrega, com o resto do detalhe visível | atendido | `apps/web/src/app/features/trips/trip-detail/trip-detail-page.html:29-34`; testes em `trip-detail-page.spec.ts:250-264` |
| CA10: mensagem de mapa indisponível com o texto novo da spec (`spec.md:44`: "Não foi possível carregar o mapa. As informações da viagem continuam disponíveis.") e o resto do detalhe visível | atendido. O texto é idêntico ao da spec, letra por letra. | `trip-detail-page.html:37`; constante `trip-detail-page.spec.ts:53-54`; teste `trip-detail-page.spec.ts:281-287` |
| CA4: trajeto no mapa (Leaflet + OSM, `fitBounds` na rota) | atendido | `trip-route-map.spec.ts:63-108`; mapa liberado pelo `@defer` em `trip-detail-page.spec.ts:269-277` |
| Decisão aceita em `tarefa-06-decisoes-r1.md` #1: o teste `trip-route-map.spec.ts` falhava de forma intermitente | resolvido | Os dois specs usam o mesmo mock do `leaflet`, guardado em `globalThis` com a chave `Symbol.for('bora-la-utfpr/leaflet-mock')` (`trip-route-map.spec.ts:4-38`, `trip-detail-page.spec.ts:10-51`). As implementações passam pelo construtor `vi.fn(impl)`, então o `vi.clearAllMocks()` do `beforeEach` não as apaga. |

## Apontamentos

(nenhum)

Observações:
- Estabilidade: rodei `npx ng test --watch=false` 5 vezes seguidas. As 5 terminaram iguais: 13 arquivos e 108 testes passando, sem nenhuma falha intermitente.
- O texto antigo ("continuam abaixo") não aparece mais no código de `apps/`. Ele só continua nos pareceres da rodada 1, que são registros e não devem ser editados.
- O diff (contra `27b5504`) mexe em 3 arquivos e não adiciona comportamento que a spec não pediu: `trip-detail-page.html`, `trip-detail-page.spec.ts` e `trip-route-map.spec.ts`, todos em `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/`.
