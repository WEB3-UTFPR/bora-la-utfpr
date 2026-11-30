# Parecer de Conformidade — Tarefa 6

**Veredito:** APROVADO

`npm run test:ci`: 11 arquivos de teste, 52 testes aprovados.

## Critérios verificados

| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA3 — estado derivado no serviço para conta pendente: consultar viagens permitido; solicitar e oferecer impedidos com explicação do requisito de confirmação | atendido | `apps/web/src/app/core/auth/auth.ts:17-43`, `apps/web/src/app/core/auth/auth.ts:56-57`; `apps/web/src/app/core/auth/auth.spec.ts:179-202` |
| CA3 — a consulta às permissões no serviço produz o mesmo resultado apresentado na demonstração | atendido | `apps/web/src/app/features/auth/components/account-permissions/account-permissions.ts:13-20`; `apps/web/src/app/features/auth/components/account-permissions/account-permissions.html:8-21`; `apps/web/src/app/features/auth/components/account-permissions/account-permissions.spec.ts:38-61` |
| CA3 — demonstração disponível na página após o cadastro, sem implementar os fluxos completos de viagem | atendido | `apps/web/src/app/features/auth/sign-up/sign-up.ts:12`, `apps/web/src/app/features/auth/sign-up/sign-up.ts:35`; `apps/web/src/app/features/auth/sign-up/sign-up.html:130-132`; `apps/web/src/app/features/auth/sign-up/sign-up.spec.ts:417-482`; `apps/web/src/app/features/auth/components/account-permissions/account-permissions.spec.ts:60` |
| CA3 — pontos de integração pendentes marcados com `// TODO #9`, `// TODO #4`, `// TODO #6` e `// TODO #8`, conforme a premissa da spec | atendido | `apps/web/src/app/core/auth/auth.ts:30`, `apps/web/src/app/core/auth/auth.ts:32`, `apps/web/src/app/core/auth/auth.ts:37` |
| CA4 — efeito da confirmação nas permissões e ausência de papel de motorista | fora desta tarefa (Tarefa 7) | — |

## Apontamentos bloqueantes

Nenhum.

## Sugestões (não bloqueantes)

1. `apps/web/src/app/features/auth/sign-up/sign-up.spec.ts:441-450` — o teste da página injeta as permissões já calculadas no mock do `AuthService`; a cadeia completa de evidência fica nos testes com o serviço real (`apps/web/src/app/core/auth/auth.spec.ts:189-202` e `apps/web/src/app/features/auth/components/account-permissions/account-permissions.spec.ts:38-61`). Observação sobre a prova do critério, sem impacto no atendimento de CA3.
