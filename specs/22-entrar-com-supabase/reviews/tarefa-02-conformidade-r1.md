# Parecer de Conformidade — Tarefa 2

**Veredito:** APROVADO

Os 4 arquivos de teste da tarefa rodam: 178 de 178 passam. A suíte completa não foi rodada, como pedido.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1: entrar pelo Supabase, carregar perfil e permissões, ir para `returnUrl` ou `/trips` | atendido | `apps/web/src/app/core/auth/auth.ts:336-360`. Teste em `auth.spec.ts:986` e seguintes. O retorno ao `returnUrl` passando pelo dublê é provado em `app.spec.ts:437`, `:460` e `:489`. |
| CA2: mensagem "E-mail ou senha incorretos. Confira e tente de novo." e nova tentativa | atendido | `auth.ts:89` (`invalid_credentials` vira `INVALID_CREDENTIALS`). Teste em `auth.spec.ts`, no caso que fica logo antes do `:1079`, e no `:1079` (nova tentativa). |
| CA3 (entrar): falha ou erro do Supabase ou do json-server, tempo esgotado de 15 s, mensagem em português e nova tentativa | atendido | `auth.ts:355` e o `normalizeSignInError`. Testes em `auth.spec.ts:1092`, `:1111` e `:1134`. |
| CA4: "Lembrar de mim" escolhe a gaveta antes de o Supabase gravar; sessão retomada ao reabrir; sem a marcação, ao fechar a aba é preciso entrar de novo | atendido | `auth.ts:341-345` e `restoreSession` em `:367`. Testes em `auth.spec.ts:1022`, `:1223`, `:1624` e `:1636`. |
| CA5: "Sair" encerra no Supabase e no navegador, mesmo com "Lembrar de mim" | atendido | `auth.ts:390`, com `signOut({ scope: 'local' })`. Conferi na `auth-js` instalada que `local` apaga a sessão local antes de revogar no servidor, então a pessoa sai mesmo sem rede, como diz o comentário. Testes em `auth.spec.ts:1170` e `:1647`, e em `app.spec.ts:353`. |
| CA10: sem perfil no json-server, ele é criado com o nome dos metadados ao entrar (e também ao retomar a sessão) | atendido | `auth.ts:401` (`loadProfile`). Testes em `auth.spec.ts:1046` e `:1239`. |
| Abandono "sessão expirou com o app aberto" | atendido | `auth.ts:326`: `onAuthStateChange` trata `SIGNED_OUT` e `TOKEN_REFRESHED`, e os dois têm teste. |
| Abandono "o Supabase não responde": nunca fica carregando para sempre | atendido | Tempo limite de 15 s na entrada e de 5 s no `restoreSession`, ambos com teste. |
| CA6, CA7, CA8, CA9, CA3 (cadastro) | fora desta tarefa | Ficam nas Tarefas 3 em diante. |

## Apontamentos

(nenhum)

**Sobre a observação do implementador (US03 no `app.spec.ts`):** tirar as asserções "senha antiga recusada / nova entra" não fere nenhum CA desta spec.
- Em "Fora de escopo", a redefinição de senha (US03) "continua simulada".
- A premissa diz que as contas de demonstração (`mockAuthAccounts`) "deixam de entrar pelo login".
- O efeito da troca continua provado pelo que fica gravado, em `auth.spec.ts:2019`.
- A troca está marcada com `TODO #22`.

**Para o usuário decidir (não é falha da implementação):** a spec deixa uma lacuna. Hoje a US03 CA3 da PRD ("entra com a nova senha") não é provada de ponta a ponta e, na prática, não dá para cumpri-la até a "#22 (segunda parte)". Vale confirmar que essa parte está prevista.

**Arquivo fora da lista prevista:** o `apps/web/src/app/core/auth/testing/supabase-client.stub.ts` não estava entre os arquivos previstos. É só suporte de teste, o dublê que a própria tarefa pede, e não acrescenta comportamento de produção.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/testing/supabase-client.stub.ts
- /home/user/bora-la-utfpr/apps/web/src/app/app.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.spec.ts
- /home/user/bora-la-utfpr/specs/22-entrar-com-supabase/plan.md
