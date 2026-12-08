# Decisões — Tarefa 2, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| A | `checkPasswordResetToken` não converte o erro em `AuthError` e não tem tempo limite (architecture.md §2.1) | código | aceito | |

Mensagem da falha ao conferir o link, definida por Gabriel junto com o aceite: "Não foi possível conferir o link agora. Verifique sua conexão e tente de novo."

Sugestões do revisor de código (comentário do `resetPassword`, link emitido no meio da troca, regra de validade repetida): não promovidas. Gabriel: "os opcionais não é necessário".
