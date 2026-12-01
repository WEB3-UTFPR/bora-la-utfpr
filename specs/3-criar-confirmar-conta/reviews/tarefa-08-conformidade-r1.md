# Parecer de Conformidade — Tarefa 8

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA5 — reenvio concluído disponibiliza novo link com 24h a partir da emissão, invalida o anterior, informa o resultado e não recria a conta | atendido | `apps/web/src/app/core/auth/mock-auth-data.ts:103-129`; `apps/web/src/app/core/auth/mock-auth-data.spec.ts:316-350`; `apps/web/src/app/features/auth/confirm-email/confirm-email.html:50-54`; `apps/web/src/app/features/auth/confirm-email/confirm-email.spec.ts:275-332`; `apps/web/src/app/core/auth/auth.spec.ts:406-424` |
| CA9 (completo para links substituídos) — link com estado `superseded` é recusado, mantém a conta pendente e orienta novo link; o novo link é aceito | atendido | `apps/web/src/app/core/auth/mock-auth-data.ts:157-159`; `apps/web/src/app/core/auth/mock-auth-data.spec.ts:205-242`; `apps/web/src/app/features/auth/confirm-email/confirm-email.html:28-44`; `apps/web/src/app/features/auth/confirm-email/confirm-email.spec.ts:321-331` |
| CA11 — após falha no envio inicial a conta permanece pendente e o reenvio ocorre sem repetir cadastro; falha no reenvio é informada, não publica mensagem nem invalida o link anterior, e permite nova tentativa | atendido | `apps/web/src/app/core/auth/auth.ts:129-168`; `apps/web/src/app/core/auth/auth.spec.ts:472-502`; `apps/web/src/app/features/auth/components/demo-mailbox/demo-mailbox.ts:33-57`; `apps/web/src/app/features/auth/components/demo-mailbox/demo-mailbox.html:37-55`; `apps/web/src/app/features/auth/components/demo-mailbox/demo-mailbox.spec.ts:190-232`; `apps/web/src/app/features/auth/confirm-email/confirm-email.spec.ts:334-369`; `apps/web/src/app/features/auth/sign-up/sign-up.spec.ts:487-566` |
| Escopo da tarefa — apenas arquivos previstos no plano | atendido | 11 arquivos alterados, todos listados em `specs/3-criar-confirmar-conta/plan.md:70-73` |

Execução do comando do despacho: `npm run test:ci` — 11 arquivos de teste, 88 testes aprovados.

## Apontamentos

## Sugestões não bloqueantes
1. Em `apps/web/src/app/features/auth/confirm-email/confirm-email.spec.ts:321-331`, o fluxo confirma o novo token mas não reabre o token antigo após o reenvio; a recusa do link substituído já está provada em `apps/web/src/app/core/auth/mock-auth-data.spec.ts:205-242` e implementada em `apps/web/src/app/core/auth/mock-auth-data.ts:157-159`, mas uma asserção de integração tornaria CA9 ainda mais explícito.
