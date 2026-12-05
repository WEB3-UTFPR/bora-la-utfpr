# Decisões — Tarefa 6, rodada 1

Triagem feita por Gabriel em 2026-12-05.

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| 1 | `trip-route-map.spec.ts` falha de forma intermitente (mocks do Leaflet diferentes entre arquivos de teste) | conformidade | aceito | Gabriel aprovou corrigir se o impacto for grande. Um teste que falha sem mudança de código deixa a suíte vermelha de forma aleatória no PR, então foi tratado como de grande impacto. |

Também decidido nesta triagem (fora dos apontamentos):
- Mensagem de mapa indisponível: Gabriel alterou a spec (commit `ca2861c`) para "Não foi possível carregar o mapa. As informações da viagem continuam disponíveis." O código passa a seguir o novo texto.
- Sugestão do revisor de código sobre o orçamento inicial (510 kB > 500 kB de aviso): aviso aceito, sem mudança ("passou 10 kB apenas, não é muito").
