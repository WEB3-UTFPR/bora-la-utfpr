# Parecer de Conformidade — Tarefa 4 (rodada 2)

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA6: busca sem resultado mostra o texto exato "Nenhuma carona encontrada para esse local, sentido e data. Tente outra data ou outro local." e mantém o formulário preenchido | atendido. O diff não mexe nesse caminho e o teste continua passando. | `apps/web/src/app/features/trips/trips-page.spec.ts:279` |
| CA7 (na busca): falha de rede ou de servidor mostra o texto exato "Não foi possível buscar as caronas agora. Verifique sua conexão e tente novamente.", com "Tentar novamente", sem perder o formulário | atendido. Erros HTTP de `/trips` e erros diferentes de 404 em `/places/:id` viram `SEARCH_FAILED_ERROR`. O teste confere o texto, o botão e que o formulário continua preenchido. | `apps/web/src/app/core/trips/trip.service.ts:136-142`, `trips-page.spec.ts:297` |
| CA7 (detalhe, regressão): 404 continua como indisponível (CA5) e os outros erros HTTP continuam com a mensagem de falha | atendido. O comportamento é o mesmo de antes, agora feito por `translateHttpError`/`notFoundOr`. | `trip.service.ts:165` |
| Decisão r1 nº 1 ("Cada mensagem de erro precisa ser clara sobre o problema em questão") | atendido. (a) Erro que não é HTTP não vira mais "verifique sua conexão": o service repassa o erro original (teste com `TypeError`). A tela mostra uma mensagem genérica sem falar de conexão e manda o erro ao `ErrorHandler`. (b) Local removido (404 em `/places/:id`) tem mensagem própria e não oferece "Tentar novamente", porque repetir a busca não resolve. (c) Falha de rede ao carregar a lista de locais tem mensagem própria, que fala dos locais. | `trip.service.ts:127-142`, `trips-page.ts:129-139`, `trip.service.spec.ts` (testes PLACE_UNAVAILABLE / não-HTTP), `trips-page.spec.ts:374,393,426` |
| Abandono: a conexão cai durante a consulta (mantém o formulário e oferece "Tentar novamente") | atendido | `trips-page.spec.ts:297` |
| Testes | 13 arquivos e 108 testes passando (`npx ng test --watch=false`) | — |

## Apontamentos

Nenhum.

Para o registro (não reprova): a tabela "Mensagens exibidas" da spec ainda não traz os textos novos criados para atender a decisão r1. São eles: "Não foi possível carregar os locais agora. Verifique sua conexão e tente novamente.", "O local escolhido não está mais disponível. Escolha outro local.", "Algo deu errado ao buscar as caronas. Tente novamente." e "Algo deu errado ao carregar os locais. Tente novamente.". Eles não entram em conflito com o CA6 nem com o CA7, porque cobrem situações que a spec não define. Cabe ao usuário decidir se os registra na spec.
