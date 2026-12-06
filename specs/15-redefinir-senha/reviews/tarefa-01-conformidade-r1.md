# Parecer de Conformidade — Tarefa 1

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 (serviço): o link de recuperação aponta para `/auth/reset-password?token=<token>` e vale 1 hora a partir da emissão | atendido | `apps/web/src/app/core/auth/mock-auth-data.ts` (`issuePasswordResetLink`, `ONE_HOUR_MS`); teste em `mock-auth-data.spec.ts` "should supersede the previous active link and add a new 1h link in a single PATCH" |
| CA1 (serviço): um novo pedido invalida o link anterior (os links `active` passam a `superseded`; os `used` continuam como estão), tudo num único `PATCH` | atendido | `mock-auth-data.ts` (map de `active` para `superseded`); `mock-auth-data.spec.ts` confere o corpo exato do `PATCH`, com links anteriores ativo e usado |
| CA1 (serviço): a mensagem de demonstração `{ recipient, link, sentAt }` volta para a conta existente, e o e-mail é normalizado | atendido | `apps/web/src/app/core/auth/auth.ts` (`requestPasswordReset`); `auth.spec.ts` "should send the demo message with a 1h reset link for an existing account (CA1)" |
| CA1: a `lastMessage` da US01 não é tocada | atendido | o `PATCH` só envia `passwordResetLinks` (o teste usa `toEqual` no corpo) |
| CA5 (serviço): para e-mail sem conta, devolve `demoMessage: null`, não cria conta e não grava nada | atendido | `auth.ts` (`of(null)`); `auth.spec.ts` "...write nothing for an e-mail without account (CA5)" com `expectNone` para POST/PATCH |
| CA6 (serviço): a falha simulada vira `RESET_REQUEST_FAILED` sem gravar e sem consultar, e a nova tentativa funciona | atendido | `auth.ts` (checagem de `simulateDeliveryFailure` dentro de `defer`); `auth.spec.ts` "...on the simulated failure without writing, then allow retrying (CA6)" |
| CA6 (serviço): erro HTTP e conexão caída viram `RESET_REQUEST_FAILED` | atendido | `auth.ts` (`catchError` para `HttpErrorResponse`); `auth.spec.ts` "should turn a server error and a lost connection into RESET_REQUEST_FAILED (CA6)" |
| CA6 (serviço): tempo esgotado (15 s) vira `RESET_REQUEST_FAILED` | atendido | `auth.ts` (`RESET_REQUEST_TIMEOUT_MS`, `TimeoutError`); `auth.spec.ts` "should turn a timeout into RESET_REQUEST_FAILED after 15 seconds (CA6)" confere 14.999 ms sem erro, depois o erro, o cancelamento e nenhuma gravação |
| Texto da mensagem de falha igual ao da tabela "Mensagens exibidas" ("Não foi possível enviar o link agora...") | atendido | `auth.ts` (`createResetRequestFailedError`) |
| Abandono: a falha simulada ou a conexão caída durante o pedido informam o problema e permitem tentar de novo (parte do serviço) | atendido | mesmos testes de CA6 |
| CA1/CA5/CA6 (tela: mesma frase, aviso "nenhum e-mail real foi enviado", campo mantido, botão desabilitado) | fora desta tarefa | Tarefa 3 |
| CA2, CA3, CA4, CA7, CA8, CA9 | fora desta tarefa | Tarefas 2, 4 e 5 |

Testes: `npx ng test --watch=false` deu 33 arquivos e 478 testes, todos passando, incluindo os 7 novos desta tarefa.

Escopo: o diff mexe só nos 5 arquivos previstos no plano e não traz nenhum comportamento que a spec ou o plano não peçam. O campo opcional `passwordResetLinks` e o código `RESET_REQUEST_FAILED` são os que o plano define. Os termos não divergem do glossário de `docs/architecture.md`, que não tem termo próprio para o link de recuperação. As marcações `// TODO #22` estão presentes.

## Apontamentos

