# Parecer de Conformidade — Tarefa 1

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA4: com "Lembrar de mim" a sessão fica no `localStorage`; sem marcar, fica no `sessionStorage` (só a base técnica entra nesta tarefa) | atendido | `apps/web/src/app/core/auth/remember-me-storage.ts:29-36`, testes em `remember-me-storage.spec.ts:30-54` |
| CA5: sair apaga a sessão no navegador mesmo com "Lembrar de mim" (só a parte do storage) | atendido | `apps/web/src/app/core/auth/remember-me-storage.ts:39-42`, teste em `remember-me-storage.spec.ts:67-75` |
| Teste da tarefa: `SUPABASE_CLIENT` usa a URL e a chave do environment | atendido | `apps/web/src/app/core/auth/supabase-client.ts:7-13`, teste em `supabase-client.spec.ts:19-32`: o `fetch` simulado confere a URL e o cabeçalho `apikey` |
| O cliente guarda a sessão no storage do "Lembrar de mim" | atendido | `apps/web/src/app/core/auth/supabase-client.spec.ts:34-45` |
| CA1 a CA3 e CA6 a CA10 | fora desta tarefa (a tarefa só os destrava, como o plano diz) | — |
| Arquivos previstos (`package.json`, `environments/*`, `supabase-client.ts`, `remember-me-storage.ts` e os specs) | atendido | diff |

Rodei os dois arquivos de teste: 10 de 10 passaram. Nenhum teste acessa a internet, porque o `fetch` é simulado e a leitura da sessão vem de um dublê do storage.

## Apontamentos

Nenhum.

Observação (não é apontamento): o plano cita `environment.development.ts`, que não foi criado. Isso não quebra nada. O `angular.json` não tem `fileReplacements`, então o app só usa `apps/web/src/environments/environment.ts`, e nenhum critério da spec pede um arquivo separado para desenvolvimento.
