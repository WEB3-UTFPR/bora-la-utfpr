</Revisor de Conformidade>
<Parecer de Conformidade — Tarefa 9>
**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA7 — Impedir duplicação de e-mail já cadastrado (inclusive com variação de caixa e espaços externos) | atendido | `apps/web/src/app/core/auth/mock-auth-data.ts:81-100`, `apps/web/src/app/features/auth/sign-up/sign-up.ts:33-45` |
| CA7 — Orientar acesso à conta existente (confirmada) sem criar outra conta nem enviar nova mensagem | atendido | `apps/web/src/app/core/auth/auth.ts:199-213`, `apps/web/src/app/features/auth/sign-up/sign-up.spec.ts:609-633` |
| CA7 — Oferecer reenvio quando a conta existente estiver pendente, sem criar outra conta | atendido | `apps/web/src/app/core/auth/auth.ts:215-227`, `apps/web/src/app/features/auth/components/demo-mailbox/demo-mailbox.ts:23-26`, `apps/web/src/app/features/auth/sign-up/sign-up.spec.ts:635-708` |
| Tarefa 9 — Reconciliar registros parcialmente persistidos de perfil/identidade sem duplicar conta nem perfil | atendido | `apps/web/src/app/core/auth/mock-auth-data.ts:115-153`, `apps/web/src/app/core/auth/mock-auth-data.spec.ts:466-493` |
| Preparação para CA12 (reutilização em retomada via `registrationId`) sem invadir escopo da Tarefa 10 | atendido | `apps/web/src/app/core/auth/mock-auth-data.ts:85-95` |

## Apontamentos

Nenhum apontamento encontrado. Todos os 11 arquivos de teste (96 testes) passaram na execução de `npm run test:ci`.
