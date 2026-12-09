# Parecer de Conformidade — Tarefa 1

**Veredito:** APROVADO, com uma condição: o script ainda precisa rodar com sucesso (ver nota).

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA2: a conta B não altera nem exclui o veículo da conta A (RLS), e isso é provado por um script salvo no repositório | atendido no código. O script não rodou aqui. A evidência SQL do orquestrador (rollback, claims de A e B) bate com o que o script espera. | `supabase/migrations/20261208220000_vehicles.sql:26-36`; `scripts/verificar-rls-veiculos.mjs:58-73` |
| CA3: um visitante sem login não recebe nenhum veículo | atendido no código. O script não rodou aqui. A evidência mostra anon com SELECT = false. | `supabase/migrations/20261208220000_vehicles.sql:16,18,21-23`; `scripts/verificar-rls-veiculos.mjs:75-83` |
| Decisão 1: qualquer pessoa conectada lê (necessário para o CA4) | atendido | `supabase/migrations/20261208220000_vehicles.sql:21-23`; `scripts/verificar-rls-veiculos.mjs:59-60` |
| Decisão 2: `owner_id` preenchido com `auth.uid()`, e INSERT, UPDATE e DELETE exigem a dona | atendido | `supabase/migrations/20261208220000_vehicles.sql:8,25-36` |
| Decisão 3: `user_id` guarda o id do perfil no json-server | atendido | `supabase/migrations/20261208220000_vehicles.sql:9` |
| Teste primeiro: o script falha antes da migração e passa depois | atendido no código. Sem a tabela, o insert da conta A falha, o script registra a falha e sai com código 1. | `scripts/verificar-rls-veiculos.mjs:49-55,98-105` |
| CA1, CA4, CA5, CA6, CA7, CA8 | fora desta tarefa | — |

## Apontamentos

(nenhum)

**Nota (não é apontamento):**
- **O script não rodou.** Pela regra do revisor, teste que não roda não conta. A aprovação de CA2 e CA3 depende de o Gabriel rodar `npm run verify:rls` e ver "tudo certo". O registro dessa execução deve entrar no fluxo da tarefa antes de fechá-la.
- **A execução pode falhar por configuração do projeto, e não por RLS.** O script exige que `signUp` devolva uma sessão (`scripts/verificar-rls-veiculos.mjs:37`). Se a confirmação de e-mail estiver ligada no projeto Supabase, ele falha com "sem sessão".
- **Escopo e glossário estão ok.** Não vi escopo inflado. As colunas em snake_case (`license_plate`, `passenger_capacity`) correspondem uma a uma aos termos do glossário (`licensePlate`, `passengerCapacity`, `docs/architecture.md:294`). A conversão para camelCase cabe às tarefas do serviço.
