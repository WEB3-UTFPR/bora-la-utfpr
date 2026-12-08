# Decisões — Tarefa 9, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| A | Placa exibida sem o `LicensePlatePipe` | conformidade (A) e código (A) | aceito | |
| B | Campo `plate` diverge do glossário (`licensePlate`) | conformidade (B) | aceito | |
| C | Falha ao buscar placa e cor é engolida sem aviso | código (B) | aceito | Correção combinada: mostrar a mensagem de falha da spec ("Não foi possível concluir agora. Verifique sua conexão e tente de novo.") com "Tentar novamente". |

Na triagem, o B do parecer de código foi chamado de C.

As sugestões do revisor de código (sessão no `switchMap`, conferir `status` da viagem no Service, testes presos à URL, comentário no `openLoadedTrip`) não foram promovidas.
