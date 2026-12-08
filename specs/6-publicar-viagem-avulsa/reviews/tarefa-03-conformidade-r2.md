# Parecer de Conformidade — Tarefa 3 (rodada 2)

**Veredito:** APROVADO

Revisei o diff do stage (`git diff --cached`, base 5b4ed76) e não alterei nenhum arquivo. Rodei `cd apps/web && npx ng test --watch=false`: 16 arquivos e 182 testes, todos verdes.

## Critérios verificados
| Critério (da spec / decisão aceita) | Situação | Onde |
| --- | --- | --- |
| Decisão 1 / spec:50: defeito interno na consulta do CEP mostra `Algo deu errado ao consultar o CEP. Preencha o endereço manualmente.` | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:64-65`, `:435-441` (o defeito vai para o `ErrorHandler`); teste `trip-form-page.spec.ts:601` (mensagem na tela, a mensagem técnica não aparece) e `:629` (texto exato) |
| Decisão 1 / CA8: depois do defeito, dá para digitar o endereço à mão e o próximo CEP volta a ser consultado | atendido | `trip-form-page.ts:330-338` (o `catchError` fica dentro do `switchMap`, então a assinatura continua viva); teste `trip-form-page.spec.ts:601` (rua habilitada, o próximo CEP faz GET na ViaCEP, preenche a rua e a mensagem some) |
| Decisão 2: o teste não fixa mais `flush(null)` + `TypeError` como contrato | atendido | `apps/web/src/app/core/address/address.service.spec.ts:114-124`: o defeito é injetado no `HttpClient.get`. O teste exige que o erro passe sem mudança (`toBe(defect)`) e que **não** vire `CEP_SERVICE_UNAVAILABLE` |
| CA8: CEP encontrado, CEP inexistente, ViaCEP fora do ar e formato inválido, com os textos da spec:41-43 | atendido (sem regressão) | testes de r1 de `address.service.spec.ts` e `trip-form-page.spec.ts` continuam verdes |

## Apontamentos

