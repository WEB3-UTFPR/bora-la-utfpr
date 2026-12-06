# Parecer de Conformidade — Tarefa 2

**Veredito:** APONTAMENTOS

Testes: `npx ng test --watch=false` passou. 14 arquivos, 130 testes, nenhuma falha. Revisão somente leitura: nenhum arquivo foi alterado.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA3: vagas só de 1 até a capacidade do veículo | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:73`, `:145`; teste `trip-form-page.spec.ts:275` (1 e 4 aceitos; 0, 5, 2.5 e -1 recusados, com a mensagem da spec) |
| CA3: trocar para veículo menor mostra o valor acima do limite como erro | atendido | `trip-form-page.ts:211` (revalida as vagas quando o veículo muda); teste `trip-form-page.spec.ts:297` (4 vagas, troca para capacidade 2, mensagem "entre 1 e 2") |
| CA5: cada campo obrigatório mostra "Informe <o campo>." | atendido | `trip-form-page.ts:218`, `trip-form-page.html` (um `@if (fieldErrors().x)` por campo); testes `spec.ts:204`, `:227`, `:239` (o `:239` prova o blur pela interface) |
| CA5: saída no passado mostra "A saída precisa ser depois de agora." | atendido | `trip-form-page.ts:90`, `:148`; teste `spec.ts:316` (a mensagem aparece e some ao corrigir a data) |
| CA5: "Publicar" fica desabilitado com erro | atendido na implementação, mas o teste não prova (ver apontamento 1) | `trip-form-page.ts:181`, `trip-form-page.html:170`; teste `spec.ts:334` |
| CA10: sair da tela antes de publicar não cria viagem | atendido | teste `spec.ts:348` (`fixture.destroy()` e depois `expectNone` de POST); `httpMock.verify()` no `afterEach` |
| CA8 (CEP), CA1/CA6 (rota e liberação), CA4/CA7 (envio) | fora desta tarefa | campo `cep` ausente, de propósito (T3); `route` sempre `null` (T4) |

Observação, não é apontamento: os campos `placeId`/"Ponto no mapa" e a busca de `places` sem o campus entraram nesta tarefa. A spec pede isso (tabela "Ponto no mapa"), o plan lista `placeId` no formulário, e a tarefa precisa deles para mostrar a mensagem obrigatória desse campo. Tirar o campus segue a RN06/CA2. Não considero escopo inflado. Os termos (`offeredSeats`, `vehicleId`, `direction`) batem com o glossário de `docs/architecture.md:294`.

## Apontamentos
1. **O teste de "Publicar desabilitado com erro" não depende do erro** — `apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts:334`
   Critério violado: CA5, "... **então** cada campo mostra sua mensagem e o botão "Publicar" fica desabilitado". Texto da tarefa: "prova [...] botão "Publicar" desabilitado com erro".
   Evidência: `isPublishDisabled` (`trip-form-page.ts:181`) devolve `this.tripForm.invalid || this.route() === null`. Nesta tarefa `route` é sempre `null` (`trip-form-page.ts:179`). Então o botão fica desabilitado com ou sem erro, e o teste continuaria verde mesmo sem o trecho `this.tripForm.invalid ||`. A asserção `expect(page.tripForm.valid).toBe(false)` prova o validador, não a ligação entre erro e botão. A implementação está certa; o que falta é a prova. Uma saída é a T4 cobrir o caso "rota calculada + formulário inválido → Publicar desabilitado". Se essa for a decisão, a triagem deve registrar que essa parte do CA5 passa para a T4.
