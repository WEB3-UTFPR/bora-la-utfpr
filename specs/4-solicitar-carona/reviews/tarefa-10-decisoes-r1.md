# Decisões — Tarefa 10, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| A | Requisição inesperada no json-server simulado (`answerFromDb`) lança erro dentro do `vi.waitFor` e a falha se perde | código (A) | aceito | Correção combinada: registrar as requisições inesperadas numa lista e falhar se ela não estiver vazia. |

O revisor de conformidade aprovou sem apontamentos. As sugestões do revisor de código (seletores por classe, estado inicial no store, parâmetros desconhecidos, tempo limite do `waitFor`, dois relógios, helpers no nível do arquivo) não foram promovidas.
