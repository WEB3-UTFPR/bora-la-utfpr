# Decisões — Tarefa 7, rodada 1

| # | Apontamento (resumo) | Parecer | Decisão | Justificativa |
| --- | --- | --- | --- | --- |
| 1 | Falha de rede/servidor vira "link inválido", sem erro normalizado nem retentativa | código | aceito | — |
| 2 | Operação sem limite de espera de 15 s; tela pode ficar presa em "Confirmando..." | código | aceito | — |
| 3 | Tipos do contrato (`ConfirmationStatus`/`ConfirmationResult`) em `mock-auth-data.ts`; mover para `auth.model.ts` | código | aceito (sugestão promovida) | — |
| 4 | `input()` lido só no `ngOnInit`; página deve reagir a mudança do token (`effect()`) | código | aceito (sugestão promovida) | — |
| 5 | `'idle'` sem `@case` e `@switch` sem `@default`; valor fora da união deixa a página em branco | código | aceito (sugestão promovida) | — |
| 6 | Teste de componente mocka o `AuthService` inteiro; plano previa integração real | código + conformidade | aceito (sugestão promovida) | — |
| 7 | Parametrização parcial: o caso "ativo" é `it` isolado, não `it.each` | conformidade | aceito (sugestão promovida) | — |
| 8 | `render()` chama `detectChanges()` duas vezes | código | aceito (sugestão promovida) | — |
| 9 | Asserções redundantes/que não podem falhar; `PermissionMap` duplicado; provar "sem motorista" comparando o corpo do PATCH inteiro (`toEqual`) | código + conformidade | aceito (sugestão promovida) | — |
| 10 | Busca duplicada e ramo morto `if (!link)` em `mock-auth-data.ts` | código | aceito (sugestão promovida) | — |
| 11 | Over-fetch do `GET /mockAuthAccounts` e link `active` em conta já confirmada reescrevendo `emailConfirmedAt` | código | aceito (sugestão promovida) | — |
