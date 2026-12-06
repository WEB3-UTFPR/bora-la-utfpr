# Parecer de Conformidade — Tarefa 9

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| A premissa "Assume que" diz que o bloqueio é lido de `blockedUntil`, preenchido à mão até a #14 (US12). O código do substituto precisa ter o marcador `// TODO #14` | atendido | `apps/web/src/app/core/auth/auth.model.ts:41`: o marcador fica logo acima de `blockedUntil?: string \| null;`. O texto do marcador concorda com a premissa: preenchido à mão hoje, aplicado pelo sistema na US12. |
| Fora de escopo: "Aplicar ou contar o bloqueio (US12, #14); aqui só se lê `blockedUntil`" | atendido | O diff muda só um comentário e não traz comportamento novo, então o escopo não cresceu. |
| Mapa do §6 da arquitetura alinhado ao código (`SignInPage` → `SignIn`) | atendido | `docs/architecture.md:426`. O código usa o mesmo nome: `apps/web/src/app/features/auth/sign-in/sign-in.ts:59` declara `export class SignIn`. Procurei `SignInPage` em `apps/web/src` e em `docs` e não há mais nenhuma ocorrência. |
| Verificação da tarefa: `grep "TODO #14" apps/web/src` encontra o marcador | atendido | Uma ocorrência, em `auth.model.ts:41`. |
| A suíte inteira continua verde | atendido | `npm run test:ci`: 33 arquivos de teste e 471 testes passaram. `ng lint`: "All files pass linting." |

O diff de `specs/11-entrar-sair-conta/plan.md` só acrescenta o texto da própria Tarefa 9, que é o mesmo do despacho. Não há outra mudança.

## Apontamentos

