# Parecer de Conformidade — Tarefa 6

**Veredito:** APONTAMENTOS

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA10: texto de espera enquanto o mapa não carregou, com os dados da viagem visíveis | atendido | `apps/web/src/app/features/trips/trip-detail/trip-detail-page.html:29-34` (`@placeholder` e `@loading`); testes em `trip-detail-page.spec.ts:182-199` |
| CA10: mensagem de mapa indisponível na falha, com os dados visíveis | atendido. O texto é idêntico ao da tabela "Mensagens exibidas" | `trip-detail-page.html:35-39`; teste em `trip-detail-page.spec.ts:213-221` |
| CA10: mapa aparece depois de liberado, com os dados visíveis | atendido | `trip-detail-page.html:29-30`; teste em `trip-detail-page.spec.ts:201-211` |
| Decisão "Mapa": só carrega quando a pessoa rola até ele | atendido (`@defer (on viewport)`) | `trip-detail-page.html:29` |
| CA4: "o trajeto no mapa" no detalhe | atendido. `trip.route` entra por `input.required` e vira polyline em Leaflet com camada OSM e atribuição | `apps/web/src/app/features/trips/trip-route-map/trip-route-map.ts:28-41`; `trip-route-map.spec.ts:53-73` |
| CA4: sem placa nem cor | fora desta tarefa (o diff não mexe nisso) | — |
| Arquitetura §2: URL da camada configurável, atribuição visível | atendido. O input `tileUrl` é exigência de `docs/architecture.md:61`, então não conta como escopo inflado | `trip-route-map.ts:30` |
| Testes passam | atendido com ressalva (ver apontamento 1) | `apps/web` (`ng test`) |

## Apontamentos
1. **A suíte `trip-route-map.spec.ts` falhou inteira (4/4) na primeira execução da revisão e passou nas 6 execuções seguintes, sem nenhuma mudança no código** — `apps/web/src/app/features/trips/trip-route-map/trip-route-map.spec.ts:82` e `:96` (entre outras)
   Critério violado: CA4 "...verei ... o trajeto no mapa" e CA10, provados pelo plano com "`trip-route-map.spec.ts` prova que o componente recebe a rota por `input()` e cria a camada com atribuição do OpenStreetMap (Leaflet simulado no teste)". Pelo meu prompt, teste que não roda de forma confiável não conta como critério atendido.
   Evidência: na primeira execução de `npx ng test --watch=false` saiu "Test Files 1 failed | 10 passed; Tests 4 failed | 83 passed". As asserções com `toHaveBeenCalledWith` em `leafletMock.tileLayer` deram "Number of calls: 0", e `mapInstance.remove` deu "expected to be called at least once". Ou seja, o Leaflet simulado não foi chamado. As 6 execuções seguintes deram 87/87. O padrão sugere que, com cache frio, o mock de `leaflet` não é aplicado ou o `afterNextRender` não dispara antes das asserções. O primeiro cenário é justamente o de um CI limpo. Não confirmei a causa porque limpar o cache exigiria alterar arquivos, e isso é vedado ao revisor.

---

Avaliação pedida sobre "...continuam abaixo": **não é apontamento contra a implementação.** A mensagem é cópia literal da tabela "Mensagens exibidas" da spec (`spec.md:44`), e trocá-la seria desvio de conformidade. Pôr o mapa abaixo dos dados também segue a spec: a decisão "Mapa" (`spec.md:35`) diz que ele "só é carregado quando a pessoa rola até ele", o que pressupõe o mapa abaixo dos dados. Com isso, a mensagem de erro aparece abaixo das informações, e "continuam abaixo" fica factualmente errado na tela. A contradição está na própria spec. Corrigi-la (por exemplo, "continuam acima" ou "continuam disponíveis") é decisão do usuário, numa alteração da spec feita por ele. O implementador e o revisor não devem decidir isso.

Arquivos relevantes:
- /home/user/bora-la-utfpr/specs/9-encontrar-caronas/spec.md
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-route-map/trip-route-map.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-route-map/trip-route-map.spec.ts

Observação: gravei um log de teste em /tmp/rc-t6.log, fora do repositório. Nenhum arquivo do repositório foi alterado.
