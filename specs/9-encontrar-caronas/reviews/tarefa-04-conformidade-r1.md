# Parecer de Conformidade — Tarefa 4

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA6: uma busca sem resultado mostra a mensagem exata da tabela "Mensagens exibidas" | atendido | `apps/web/src/app/features/trips/trips-page.html:20-21`, `trips-page.ts` (`EMPTY_SEARCH_MESSAGE`); teste `trips-page.spec.ts:219-237` |
| CA6: o formulário continua preenchido depois da busca vazia | atendido | teste `trips-page.spec.ts:219-237` confere o valor do formulário (`getRawValue`) e o `#trip-search-date` |
| CA7 (na busca): a falha de rede ou do servidor vira `{ code: 'NETWORK_ERROR', message }` no Service, com a mensagem exata da spec | atendido | `apps/web/src/app/core/trips/trip.service.ts:14-15, 46-50, 74, 103`; `trip.model.ts:36-42`; testes `trip.service.spec.ts:210-251` (rede, 500 e `/places`) |
| CA7 (na busca): a mensagem de falha aparece com o botão "Tentar novamente" | atendido | `trips-page.html:12-17`; teste `trips-page.spec.ts:239-287` |
| CA7 (na busca): "Tentar novamente" refaz a mesma busca sem perder o que foi preenchido | atendido | `trips-page.ts` `onRetry`/`runSearch` (guarda `submittedSearch`); o teste confere as mesmas URLs (`place-centro`, `from-campus`) depois do clique, o alerta some, o resultado aparece e o formulário continua igual |
| Abandono: "a resposta que chegar depois é descartada" quando a pessoa sai da tela | atendido | `trips-page.ts` `takeUntilDestroyed(this.destroyRef)` em `runSearch`; teste `trips-page.spec.ts:314-325` prova que as duas requisições pendentes são canceladas no `destroy` |
| Abandono: "a tela encerra o carregamento, mantém o formulário e oferece Tentar novamente" | atendido | `searchError` aparece no lugar dos resultados; o formulário fica igual (mesmo teste da CA7) |
| CA7 no detalhe | fora desta tarefa (Tarefa 5) | — |
| Glossário (`docs/architecture.md` §5.1) e o contrato de erro (§2.1: `code` e `message` em português, a tela só mostra a mensagem e oferece nova tentativa) | atendido | `trip.model.ts:36-42` |

O que foi verificado:
- **Testes:** `npx ng test --watch=false` passou, com 9 arquivos e 65 testes aprovados.
- **Arquivos alterados:** são os 5 previstos e mais o `trip.model.ts`, que o despacho autorizou.
- **Falha ao carregar a lista de locais:** não é escopo inflado. A tela de busca não funciona sem os locais, então isso é uma "falha na consulta" da busca (CA7 e §2.1, "permite nova tentativa"). A mensagem e o botão são os mesmos da spec, e não surgiu nenhuma mensagem fora da tabela.

## Apontamentos

