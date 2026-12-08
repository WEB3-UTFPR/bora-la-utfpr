# Decisões — Tarefa 6, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| A | Conta pendente ou bloqueada que entra pelo botão "Solicitar carona" cai na busca e não volta para a viagem (CA11) | conformidade (A) | aceito | |

Correção combinada com Gabriel: incluir `features/auth/sign-in/sign-in.ts` e `.spec.ts` na Tarefa 6. A volta pelo `returnUrl` passa a valer também para o detalhe de uma viagem (`/trips/<id>`), que é página pública; as demais páginas seguem a regra da US02.

O revisor de código aprovou sem apontamentos. As sugestões dele (exportar `isRideServiceError`, leitura da sessão repetida, testes presos à sequência HTTP, comentário sobre `isOwnTrip`) não foram promovidas.
