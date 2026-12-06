# Parecer de Conformidade — Tarefa 5 (rodada 2)

**Veredito:** APROVADO

Revisei o diff do stage (`git diff --cached`, base 5b4ed76) e não alterei nenhum arquivo. Rodei `cd apps/web && npx ng test --watch=false`: 16 arquivos e 182 testes, todos verdes.

## Critérios verificados
| Critério (da spec / decisão aceita) | Situação | Onde |
| --- | --- | --- |
| Decisão 1 / spec:34 e spec:53: mensagem de sucesso `Viagem publicada!` no detalhe `/trips/<id>` | atendido | `apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts:13`, `:35-37`; `trip-detail-page.html:5-9` (`role="status"`); teste `trip-detail-page.spec.ts:128-140` (chegando com `state.published`, o texto aparece no `role="status"` e o texto exato é conferido) |
| Decisão 1: o formulário avisa o detalhe de que a pessoa chegou por publicação | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:395-397`; testes `trip-form-page.spec.ts:869` e `:951` (navegação com `{ state: { published: true } }`, também na nova tentativa depois de uma falha) |
| A mensagem não aparece para quem abre o detalhe pela busca (não infla o comportamento da US07) | atendido | teste `trip-detail-page.spec.ts:142-149` |
| Decisão 2: o teste de `publishTrip` não exige mais `TypeError` com `flush(null)` | atendido | `apps/web/src/app/core/trips/trip.service.spec.ts:485-494`: o defeito é injetado no `HttpClient.post`. O teste exige `toBe(defect)` e que o erro **não** vire `PUBLISH_FAILED` |
| Decisão 3 / spec:52: defeito interno ao publicar mostra `Algo deu errado ao publicar a viagem. Confira os dados e toque em "Publicar" de novo.` | atendido | `trip-form-page.ts:56-57`, `:412`; teste `trip-form-page.spec.ts:~975-991` (agora exige o texto no `role="alert"`, não só que o alerta exista) e `:994` (texto exato) |
| CA4 e CA7 (mensagem da spec:48, campos preservados, sem clique duplo) | atendido (sem regressão) | testes de r1 continuam verdes |

Observação, não é apontamento: o teste US07 de `getPublicTrip` em `apps/web/src/app/core/trips/trip.service.spec.ts:282` ainda usa o padrão `TypeError`. Ele fica fora desta US e destas decisões. Na r1, o revisor de código já o tinha indicado para uma Issue de manutenção.

## Apontamentos

