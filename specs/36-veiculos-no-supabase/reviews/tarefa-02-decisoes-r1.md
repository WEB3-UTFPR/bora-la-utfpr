# Decisões — Tarefa 2, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| 1 | Dados de veículos vão pelo SDK do Supabase, e não pelo `HttpClient`, contra o §2.1 do `architecture.md` | código | aceito | Gabriel aceitou pelo caminho "o certo, mais fácil e tranquilo de executar": registrar no §2.1 que os dados da E3 usam o cliente do Supabase dentro dos Services, com os erros convertidos ali. O código não muda. |
| 2 | Exclusão recusada pelo banco (RLS, zero linhas) aparece como sucesso | código | aceito | — |
