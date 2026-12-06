# Decisões — Tarefa 4, rodada 1

Triagem feita por Gabriel em 2026-12-06.

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| A | Depois de uma falha, o id da programação fica guardado mesmo se o formulário mudar; a nova tentativa mistura viagens antigas e novas | código (apontamento 1) | aceito | "A - Acredito que a melhor escolha seja a segunda opção da nova tentativa..., só salva o que realmente foi salvo e substituindo o que foi salvo pela metade." Caminho escolhido: na nova tentativa, acertar a programação salva com os dados atuais e apagar as viagens que não batem mais (quarto ajuste da spec). |
| B | A falha do próprio desfazer é engolida e a tela diz "Nenhuma viagem foi criada" | código (apontamento 2) | aceito | "B - Pode implementar novas mensagens de erro para caso o desfazer falhe tambem, instruindo a pessoa a realizar uma ação que possa ajudar." Texto aprovado: "Pode ser esse mesmo texto" (tabela de mensagens da spec). |
| C | Asserção `new Set(bodies).size` sempre passa em `trip.service.spec.ts:613` | código (sugestão) | aceito | "C - Aceito". Trocar por uma conferência de `departureAt` distintos. |
