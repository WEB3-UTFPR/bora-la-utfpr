# Decisões — Tarefa 7, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| A | `RIDE_ERROR_CODES` + `isRideServiceError` copiados em duas telas; o reconhecimento do erro deve ficar em `core/rides/` | código (A) | aceito | |
| B | Rótulo "Aguardando confirmação do passageiro" não está na spec; a tela deve usar "Aguardando sua confirmação" | conformidade (A) | aceito | |

Na triagem, o apontamento A do parecer de conformidade foi chamado de B, para não confundir com o A do parecer de código.

Para corrigir A, a Tarefa 7 passa a incluir `core/rides/` (o reconhecedor exportado e o teste dele) e `features/trips/trip-detail/trip-detail-page.ts` (passa a usar o reconhecedor exportado).

As sugestões do revisor de código (lista some ao recarregar, recarregar depois de defeito, texto do estado vazio, visibilidade dos manipuladores) não foram promovidas.
