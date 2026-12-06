# Decisões — Tarefa 2, rodada 1

Triagem feita por Gabriel em 2026-12-06.

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| A | `isSignedIn` fica verdadeiro sem senha conferida (cadastro no ramo "existing-pending"); `confirmEmail`/`resendConfirmation` trocam a conta sem trocar o perfil | conformidade (apontamento 1) | aceito | "A - Aceito". Só conta como conectado quem passou por `signIn` ou acabou de criar a própria conta. |
| B | `SignInResult` entrega a conta crua (resumo, sal, tokens) para as telas | código (sugestão 1, promovida) | aceito | "B - Aceito" |
| C | Data do bloqueio formatada à mão; usar `formatDate` de `@angular/common` | código (sugestão 2, promovida) | aceito | "C - Aceito" |
| D | Comentário do `computed` que lê o relógio descreve errado quando o bloqueio é recalculado | código (sugestão 3, promovida) | aceito | "D - Aceito" |
| E | `AUTH_CLOCK` mora em `mock-auth-data.ts`, que será removido na E3 | código (sugestão 4, promovida) | aceito | "E - Aceito" |
| F | Normalização do e-mail (`trim().toLowerCase()`) copiada em vários pontos; criar `normalizeEmail` única | código (sugestão 5, promovida) | aceito | "F - Aceito" |
