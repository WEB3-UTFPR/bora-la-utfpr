# Decisões — Tarefa 4, rodada 1

Triagem feita por Gabriel em 2026-12-06. Os dois pareceres vieram APROVADO; as linhas abaixo são sugestões do revisor de código apresentadas para promoção.

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| A | Inscrição do envio sem `takeUntilDestroyed`: quem sai da tela durante o envio é levado depois para `/trips` ou o `returnUrl` | código (sugestão 4, promovida) | aceito | "A - Aceito" |
| B | Validador de e-mail importado do arquivo do componente de cadastro | código (sugestão 1) | recusado | "o resto não precisa": acoplamento dentro da mesma feature, sem efeito para a pessoa. |
| C | `aria-describedby` sempre presente, mesmo sem mensagem de erro | código (sugestão 5) | recusado | "o resto não precisa": as mensagens já são ligadas aos campos quando aparecem. |
| D | Largura máxima (`480px`) repetida entre cadastro e entrada | código (sugestão 6) | recusado | "o resto não precisa": ajuste visual sem diferença hoje. |
