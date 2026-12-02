# Parecer de Conformidade — Tarefa 10

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA12 — não afirmar criação ou falha sem evidência em resposta perdida/timeout de 15s | atendido | `apps/web/src/app/core/auth/auth.ts:282-301` (timeout e mapeamento para `UNKNOWN_OUTCOME`); `apps/web/src/app/core/auth/mock-auth-data.ts:124-136` (gravação sem resposta não vira falha); `apps/web/src/app/core/auth/mock-auth-data.ts:41-47` (mensagem de incerteza) |
| CA12 — encerrar carregamento e exibir mensagem de incerteza | atendido | `apps/web/src/app/features/auth/sign-up/sign-up.ts:104-106,114-122`; `apps/web/src/app/features/auth/sign-up/sign-up.html:10-14`; teste em `apps/web/src/app/features/auth/sign-up/sign-up.spec.ts:578-616` (sem `delivery-success`, sem `delivery-failure`, botão habilitado, campos preservados) |
| CA12 — retomar consultando estado persistido, reutilizar Tarefa 9 e oferecer acesso/reenvio sem duplicação | atendido | `apps/web/src/app/core/auth/mock-auth-data.ts:98-139` (GET + reconciliação); `apps/web/src/app/core/auth/auth.ts:209-235` (`existing-pending` com orientação de acesso/reenvio); teste integrado em `apps/web/src/app/features/auth/sign-up/sign-up.spec.ts:719-838` (nenhum segundo POST em `mockAuthAccounts`, PATCH de reenvio e mensagem exibida) |
| CA12 — repetir o cenário saindo da página após o envio e retornando | atendido | `apps/web/src/app/features/auth/sign-up/sign-up.spec.ts:766-838` (`fixture.destroy()`, novo componente, novo envio e reconciliação) |
| CA7 — regressão de duplicação/orientação de acesso e reenvio | atendido | `apps/web/src/app/core/auth/mock-auth-data.spec.ts:578-609`; `apps/web/src/app/features/auth/sign-up/sign-up.spec.ts:812-838` |
| CA8 — regressão de abandono antes do envio | fora desta tarefa | Pertence à Tarefa 3; suíte completa segue aprovada |
| Escopo, glossário e casos de abandono da spec | atendido | Alterações restritas aos sete arquivos previstos no plano; sem novos termos divergentes de `docs/architecture.md`; perda de resposta, saída da página e queda de conexão tratados sem afirmação infundada |
| Execução da suíte (`npm run test:ci`, comando previsto em `docs/architecture.md`) | atendido | 11 arquivos de teste, 103 testes aprovados |

## Apontamentos
