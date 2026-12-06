# Parecer de Conformidade — Tarefa 3

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA8: com um CEP de 8 números, faz `GET https://viacep.com.br/ws/<cep>/json/` (decisão "Endereço de encontro") | atendido | `apps/web/src/app/core/address/address.service.ts:68`; teste `address.service.spec.ts:42` (confere a URL exata e o método GET) |
| CA8: quando a ViaCEP responde, rua, bairro e cidade são preenchidos | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:256-272`; teste `trip-form-page.spec.ts:439` (lê o valor dos inputs no DOM; o número continua vazio) |
| CA8: CEP inexistente mostra "CEP não encontrado. Confira os números ou preencha o endereço manualmente." | atendido | `address.service.ts:50`, `trip-form-page.html:60`; testes `address.service.spec.ts:65,78` e `trip-form-page.spec.ts:455` |
| CA8: ViaCEP fora do ar mostra "Não foi possível consultar o CEP agora. Preencha o endereço manualmente." | atendido | `address.service.ts:75`; testes `address.service.spec.ts:88,101` (falha de rede e 503) e `trip-form-page.spec.ts:475` |
| CA8: dá para digitar o endereço à mão (depois de uma falha e depois de um preenchimento automático) | atendido | testes `trip-form-page.spec.ts:455,475,490` (digitação pelo DOM, input não desabilitado, valor chega no form) |
| Mensagem "Informe um CEP com 8 números." para CEP em formato inválido | atendido | `trip-form-page.ts:114,239`, `trip-form-page.html:57`; testes `trip-form-page.spec.ts:407,418` (CEP incompleto e com letra; nenhuma chamada à ViaCEP) |
| Abandono: "Se a ViaCEP cair, o endereço pode ser digitado à mão (CA8)" | atendido | mesmos testes de `trip-form-page.spec.ts:475` |
| Conversão para `Address { street, neighborhood, city, state }` (plan.md) | atendido | `apps/web/src/app/core/address/address.model.ts`; teste `address.service.spec.ts:42` |
| CA1–CA7, CA9, CA10 | fora desta tarefa | — |

Testes: `npx ng test --watch=false` passou com 15 arquivos e 147 testes, 0 falhas.

Observações que não reprovam:
- O CEP é opcional: vazio não mostra mensagem e não bloqueia o formulário (`trip-form-page.spec.ts:428`). A spec não diz que o CEP é obrigatório, diz que o endereço pode ser digitado à mão sem ele, então essa leitura está de acordo com ela.
- Apagar a mensagem de consulta quando o CEP muda (`trip-form-page.spec.ts:504`) e aceitar CEP com máscara (`address.service.spec.ts:59`) são detalhes que servem para cumprir o CA8. Não são funcionalidade nova fora da spec.
- O glossário do `docs/architecture.md` não define termos para endereço/CEP. Os nomes usados (`Address`, `lookupCep`, `CEP_NOT_FOUND`, `CEP_SERVICE_UNAVAILABLE`) são os mesmos do `plan.md`.

## Apontamentos

