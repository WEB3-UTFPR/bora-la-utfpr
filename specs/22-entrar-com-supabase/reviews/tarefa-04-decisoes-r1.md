# Decisões — Tarefa 4, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| 1 | O interceptor mantém um `Authorization` que a requisição já trouxe (regra não prevista no CA9) | conformidade | recusado | Hoje nenhuma requisição do app define Authorization por conta própria, e não sobrescrever um cabeçalho explícito é a prática segura para interceptors. (Gabriel, 08/12/2026) |
