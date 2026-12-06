# Parecer de Conformidade — Tarefa 3

**Veredito:** APONTAMENTOS

Encontrei um apontamento. A Tarefa 3 atende a todos os critérios da spec (CA2, CA3, CA4 na parte do serviço, CA10 e o abandono). O único problema é uma divergência do plan.md aprovado no tratamento de falha durante a retomada da sessão. Testes: `cd apps/web && npx ng test --watch=false` passou: 31 arquivos e 409 testes, sem falhas. O diff tem 7 arquivos, todos na lista da tarefa ou no ajuste técnico aprovado (`mock-auth-data.ts` e `.spec.ts` com `findAccountById`). Não há termo divergente do glossário de `docs/architecture.md` §5.1.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA2 — "Lembrar de mim" marcado guarda a sessão no `localStorage` e ela volta ao reabrir o app | atendido | `apps/web/src/app/core/auth/session-store.ts:57`, `auth.ts:257`, `auth.ts:272`, `app.config.ts:24`; testes `auth.spec.ts:1404`, `auth.spec.ts:1454`, `session-store.spec.ts` |
| CA3 — desmarcado guarda no `sessionStorage`; recarregar a aba não desconecta | atendido | `session-store.ts:57`, `session-store.ts:70`; testes `auth.spec.ts:1411`, `auth.spec.ts:1470` |
| CA4 (serviço) — "Sair" encerra a sessão mesmo com "lembrar" e limpa as duas gavetas e os sinais | atendido | `auth.ts:301`, `session-store.ts:77`; testes `auth.spec.ts:1596`, `auth.spec.ts:1608`, `auth.spec.ts:1618`. A mensagem e o menu ficam para a Tarefa 5. |
| CA10 (sessão) — a sessão guardada não tem senha, resumo nem sal | atendido | `session-store.ts:57-64` grava só `{ accountId, userId }` mesmo se receber mais campos, e `parseSession` relê só esses dois; testes `auth.spec.ts:1418` e `session-store.spec.ts` (campos extras) |
| Decisão "Lembrar de mim" — guarda só a identificação da conta e do perfil | atendido | `session-store.ts:7-11`, chave `bora-la.session` |
| Abandono — sessão estragada é descartada, a pessoa fica desconectada, sem erro | atendido | `session-store.ts` (`parseSession` devolve `null` com JSON inválido ou campos faltando ou errados), `auth.ts:272-280` limpa as gavetas; teste `auth.spec.ts:1488` |
| Abandono — conta apagada é descartada, a pessoa fica desconectada, sem erro | atendido | `mock-auth-data.ts:95` (404 vira `null`), `auth.ts:282-287`; testes `auth.spec.ts:1503` e `auth.spec.ts:1516` (perfil faltando ou de outra pessoa) |
| Decisão: tempo limite de 5 s na retomada | sem conflito com a spec | `auth.ts:45`, `auth.ts:281`; teste `auth.spec.ts:1554` (completa aos 5000 ms, não antes, sem erro). A spec não fixa valor. Para falha, ver o apontamento 1. |
| Decisão: defeito interno na retomada vai ao `ErrorHandler` | sem conflito com a spec | `auth.ts:291-296`; teste `auth.spec.ts:1580`. Segue o padrão de erros do plan.md. Para manter o bilhete, ver o apontamento 1. |
| Decisão: com bilhete nas duas gavetas, vale o do `sessionStorage` | sem conflito com a spec | `session-store.ts:71`; a spec não trata o caso. "Sair" limpa as duas de qualquer forma. |
| Decisão: falha de rede mantém o bilhete | diverge do plan.md | ver o apontamento 1 |
| Decisão: o cadastro não grava nem apaga bilhete | sem conflito com a spec | teste `auth.spec.ts:1438`; a spec da US02 não pede que o cadastro guarde sessão |
| Decisão: o ramo "created" do `signUp` usa `startSession` nos três desfechos | sem conflito com a spec | `auth.ts` (ramo "created" do `signUp`). Antes, o identificador da conta conectada (`signedInAccountId`) era gravado antes do envio do link e ficava gravado se o envio estourasse o tempo. Agora não fica gravado. `isSignedIn` já era falso nesse caso, porque conta e perfil não eram preenchidos, então nenhum CA muda. Os testes da US01 continuam passando. |

## Apontamentos
1. **Falha na retomada mantém o bilhete, mas o plan.md aprovado manda descartar** — `apps/web/src/app/core/auth/auth.ts:272-298` (comentário e `catchError` em `:291`); testes `auth.spec.ts:1533`, `auth.spec.ts:1554`, `auth.spec.ts:1580`
   Critério violado: plan.md, Decisões técnicas, "Sessão (CA2, CA3, CA4)" (linha 20): "Chave estragada, conta inexistente **ou falha** descartam a sessão sem erro na tela."
   Evidência: em falha de rede (status 0), erro 500, tempo esgotado de 5 s e defeito interno, `restoreSession()` deixa a pessoa desconectada mas mantém o bilhete na gaveta. Os três testes acima afirmam que o bilhete continua guardado (`toEqual(storedSession)`). Então essa decisão não é das que "a tarefa não fixava": o plano aprovado fixa o oposto, e o implementador mudou sem registrar ajuste técnico, como foi feito com `findAccountById`. A spec não trata falha de rede ao reabrir o app, então não há violação da spec. Mesmo assim, o efeito aparece para a pessoa: o menu mostra "Entrar" (desconectada) e, na próxima abertura com o servidor de volta, ela reaparece conectada sem ter entrado de novo. Cabe ao usuário decidir se o código segue o plano (descartar) ou se o plano ganha um ajuste técnico registrado (manter).

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/session-store.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/session-store.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/app.config.ts
- /home/user/bora-la-utfpr/specs/11-entrar-sair-conta/plan.md (linha 20)
