# Parecer de Conformidade — Parte 3 (rodada 2)

**Veredito:** APROVADO

Revisei com `git diff --cached` na branch `chore/layout-prototipo`. A Parte 3 inteira está staged: 7 arquivos, os 6 da rodada 1 mais `trips-page.spec.ts`. A referência foram os três itens aceitos em `specs/43-layout-prototipo/reviews/tarefa-03-decisoes-r1.md`, o "Critério de pronto" da Issue #43 ("Comportamento igual ao atual") e US09 CA3. Também olhei as capturas `/tmp/parte3r2-trips.png`, `-detail.png`, `-new.png` e `-vehicles.png`. Não alterei nenhum arquivo.

Testes: `cd apps/web && npx ng test --watch=false` passou com 48 arquivos e 922 testes.

## Critérios verificados
| Critério | Situação | Onde |
| --- | --- | --- |
| Item 1 (aceito): no cartão da busca, a ordem do DOM é igual à visual e o selo "Passa perto de você" é lido primeiro | atendido. O `<p-tag>` é o primeiro filho do link. A ordem do DOM é selo → "Saída às HH:mm" → "De X" → "para Y" → vagas → seta (`aria-hidden`). Saiu o `order: -1`: não há mais nenhuma propriedade `order` em `styles.css`. O horário fica em cima por estar primeiro no HTML. Na captura, a ordem visual é a mesma. | `apps/web/src/app/features/trips/trips-page.html:69-96`; `apps/web/src/styles.css` (`.trip-result-header`, `.trip-result-time`) |
| Teste do item 1 | atendido. A nova asserção (`indexOf('Passa perto de você') < indexOf('Centro, Guarapuava')`) falharia com o DOM da rodada 1, em que o selo vinha por último. Então ela prova o critério. | `apps/web/src/app/features/trips/trips-page.spec.ts:267-271` |
| Item 2 (aceito): a linha origem→destino liga os marcadores nas 3 telas | atendido. Cada contêiner declara o próprio `--route-gap`: `.trip-result-route` = sm, `.trip-detail-info` = md e `.trip-form-endpoints` = sm. Cada um usa essa variável no `gap`, e o `::after` faz `bottom: calc(-1 * var(--route-gap) - 3px)`. Nas capturas, a linha chega ao marcador do destino na busca, no detalhe (onde antes ficava curta) e em oferecer carona. | `apps/web/src/styles.css` (`.trip-result-stop-origin::after` e regras irmãs; `.trip-detail-info`; `.trip-form-endpoints`) |
| Item 3 (aceito): "Sair" com texto escuro, via `app-preset.ts` | atendido. `components.button.colorScheme.light.text.primary.color = 'var(--color-text)'`. Nas capturas, "Sair" aparece escuro sobre branco. A mudança está no preset, e não em CSS solto, como decidido na Parte 1. | `apps/web/src/app/core/theme/app-preset.ts:120-126` |
| Nenhum texto mudou | atendido. "Passa perto de você", "Saída às", "De", "para", o plural de vagas, `backLabel()`, os rótulos do `dl` do detalhe e todos os rótulos do formulário estão iguais. No formulário, o `diff -w` mostra só `div.trip-form-section` em volta dos blocos e uma classe nova em `trip-form-route-step`. | diff inteiro |
| Nenhum comportamento mudou | atendido. Não há TS de produção no diff. Os `@if`/`@for`, `formControlName`, `id`, `role="alert"`, `routerLink` e `(ngSubmit)` estão intactos, e a ordem da lista (US09 CA3) não foi tocada. | diff inteiro |
| Nada novo fora da Parte 3 | atendido. Em relação à rodada 1, entraram só o teste do item 1 e a variante `text` do preset (item 3). Não há componente, rota, serviço ou dependência nova. Os arquivos de review/decisões da tarefa 03 estão fora do stage (untracked). | `git diff --cached --stat` |

## Apontamentos

Nenhum.

Observação, não é apontamento: para cumprir o item 1, o horário passou a ser lido **antes** da rota. Antes da Issue, a ordem era rota → horário. Essa era uma das saídas propostas no parecer r1 e aceitas na triagem, e o conteúdo textual do link é o mesmo. Fica registrada só para constar no PR que a sequência de leitura do cartão é agora selo → horário → rota → vagas.

Arquivos relevantes:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/styles.css
- /home/user/bora-la-utfpr/apps/web/src/app/core/theme/app-preset.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.html
- /home/user/bora-la-utfpr/specs/43-layout-prototipo/reviews/tarefa-03-decisoes-r1.md
