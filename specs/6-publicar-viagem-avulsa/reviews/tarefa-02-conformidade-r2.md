# Parecer de Conformidade — Tarefa 2 (rodada 2)

**Veredito:** APROVADO

Revisei o diff do stage (`git diff --cached`, base 5b4ed76) e não alterei nenhum arquivo. Rodei `cd apps/web && npx ng test --watch=false`: 16 arquivos e 182 testes, todos verdes.

## Critérios verificados
| Critério (da spec / decisão aceita) | Situação | Onde |
| --- | --- | --- |
| Decisão 1: defeito interno ao carregar os pontos mostra o texto exato da spec:49, `Algo deu errado ao carregar os pontos de encontro. Toque em "Carregar pontos de novo" ou recarregue a página.` | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:59-60`, `:444-449` (o defeito vai para o `ErrorHandler`); teste `trip-form-page.spec.ts:429` (mensagem no `role="alert"`, a mensagem técnica não aparece) e `:455` (texto exato) |
| Decisão 1 / spec:49: botão "Carregar pontos de novo" que busca os pontos outra vez | atendido | `trip-form-page.ts:62`, `:214-231`, `:348-351`; `trip-form-page.html:134-143`; testes `trip-form-page.spec.ts:412` e `:429` (depois do clique sai um novo GET `/places`, o alerta some e a lista aparece) |
| Decisão 1: a falha não some mais em silêncio (erro sem `message` também gera aviso) | atendido | `trip-form-page.ts:71-78` (só um erro com a forma `{code, message: string}` é tratado como erro do service; o resto cai na mensagem genérica) |
| Decisão 2 / CA5: "Publicar" desabilitado **por causa do erro** | atendido | teste `trip-form-page.spec.ts:361-382`: rota calculada e formulário válido, então "Publicar" fica habilitado (`disabled === false`). A troca para o veículo de 2 lugares invalida as vagas, a rota continua ("Rota calculada") e o botão fica desabilitado. Agora o teste falha se `this.tripForm.invalid ||` for removido de `trip-form-page.ts:270` |
| CA3, CA5 (demais mensagens) e CA10 | atendido (sem mudanças nesta rodada) | testes de r1 continuam verdes |

Observação, não é apontamento: quando a busca dos pontos falha por HTTP (`trip-form-page.spec.ts:412`), a tela mostra `PLACES_FAILED_MESSAGE` ("Não foi possível carregar os locais agora. Verifique sua conexão e tente novamente.", `core/trips/trip.service.ts:21-22`), que já vinha da US07 e já era mostrada na r1. Agora ela vem junto com o botão "Carregar pontos de novo". A tabela da spec não tem uma linha para esse caso, e a linha 49 associa o botão só ao defeito interno. Mesmo assim, oferecer a nova tentativa segue o que a decisão 1 pediu ("não há como tentar de novo") e o §2.1 da arquitetura. Não é comportamento novo sem base. Fica a seu critério acrescentar essa situação à tabela.

## Apontamentos

