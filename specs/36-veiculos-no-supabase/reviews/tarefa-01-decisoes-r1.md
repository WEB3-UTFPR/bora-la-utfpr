# Decisões — Tarefa 1, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| 1 | A política de leitura entrega placa e cor de todos os veículos a qualquer pessoa conectada, contra o §2.1 do `architecture.md` | código | recusado | Opção escolhida pelo Gabriel no cartão de decisão: as reservas ainda estão no json-server, então o banco não sabe quem é o passageiro confirmado; restringir a leitura à dona quebraria o CA4 da spec e a RN28 do PRD. A exceção temporária foi documentada no `docs/architecture.md` (§2.1). |
