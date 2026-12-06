<Parecer de Conformidade — Tarefa 5>
**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA2 — Emissão de mensagem de demonstração destinada ao e-mail informado com link navegável para `/auth/confirm-email` após criação da conta | atendido | [mock-auth-data.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/core/auth/mock-auth-data.ts#L67-L90), [auth.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/core/auth/auth.ts#L60-L72), [demo-mailbox.html](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/components/demo-mailbox/demo-mailbox.html#L14-L27) |
| CA2 — Indicação na interface de que nenhum e-mail real foi enviado | atendido | [demo-mailbox.html](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/components/demo-mailbox/demo-mailbox.html#L3), [sign-up.html](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.html#L129), [demo-mailbox.spec.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/components/demo-mailbox/demo-mailbox.spec.ts#L45-L48) |
| CA11 (primeiro envio) — Provocar falha de envio no painel de demonstração mantendo a conta pendente com mensagem de falha distinta do sucesso | atendido | [auth.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/core/auth/auth.ts#L47-L84), [demo-mailbox.html](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/components/demo-mailbox/demo-mailbox.html#L5-L32), [auth.spec.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/core/auth/auth.spec.ts#L78-L124), [sign-up.spec.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.spec.ts#L353-L396) |
| CA11 (recuperação por reenvio) — Solicitar reenvio sem repetir cadastro | fora desta tarefa | — |

## Apontamentos
</Parecer de Conformidade — Tarefa 5>