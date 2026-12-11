# Parecer de Conformidade — Parte 1 (rodada 2)

**Veredito:** APROVADO

Fonte dos critérios: corpo da Issue #43 (item 1 e "Critério de pronto") e as três decisões aceitas em `specs/43-layout-prototipo/reviews/tarefa-01-decisoes-r1.md`.

O diff staged (`git diff --cached`) tem três arquivos:
- `apps/web/src/app/core/theme/app-preset.ts` (+89)
- `apps/web/src/styles.css` (+128/−?)
- `docs/design-tokens.md` (+19/−2)

Testes: `cd apps/web && npx ng test --watch=false` passou, com 48 arquivos e 927 testes.

## Critérios verificados
| Critério | Situação | Onde |
| --- | --- | --- |
| Decisão 1: o botão contornado `danger` volta a ter cor de perigo | atendido | `styles.css:93`. A regra agora é `.p-button-outlined.p-button-secondary:not(:disabled)` e só pega o secundário. No preset, `outlined.secondary` foi acrescentado e não existe `outlined.danger`, então o contorno de perigo segue o padrão do Aura, como antes. Os dois botões "Cancelar viagem" (`trip-detail-page.html:88-91`) e "Cancelar" (`my-trips-page.html:136-138`), ambos `severity="danger"` com `[outlined]="true"`, não são mais afetados. "Voltar" e "Recusar" (`secondary`) ficam com o fundo claro, como o protótipo pede. |
| Decisão 2: os tokens novos aparecem como confirmados pela equipe | atendido | `docs/design-tokens.md:35-49`. As cinco cores (`background`, `field`, `secondary`, `border-subtle`, `focus`) e os cinco tokens de forma têm "confirmado pela equipe", e a versão subiu para 0.3.0. Os valores batem com `styles.css:13-23`. |
| Decisão 3: o tema fica só no `app-preset.ts`, sem sobrescrever `--p-*` em `html:root` | atendido | `grep "html:root\|--p-"` em `styles.css` não retorna nada. O formField (fundo, borda, foco, padding, raio), o botão (raio, padding, `secondary`, `outlined.secondary`), o `togglebutton`, o `selectbutton` e o `checkbox` foram para o `app-preset.ts`. O `styles.css` ficou só com o que o token não cobre: `min-height`, o trilho da escolha segmentada, a sombra da opção ativa e o fundo do secundário contornado, que tem um comentário dizendo que o Aura não expõe token para isso. |
| Fundo azulado claro | atendido | `styles.css` `body` com `--color-background`; confere com `/tmp/parte1r2-*.png` |
| Cartões arredondados, com borda sutil e sombra | atendido | todos os painéis e cards usam `--radius-card`, `--shadow-card` e `--color-border-subtle`; confere nas capturas |
| Botões: primário amarelo, secundário claro, 48px | atendido | `app-preset.ts` (button root e secondary) e `styles.css:87-95` |
| Campos com fundo azulado, sem borda dura, 12px de raio e 48px de altura | atendido | `app-preset.ts` (formField) e `styles.css` (`.p-inputtext`, `.p-select`, `.p-textarea`); confere em `/tmp/parte1r2-signin.png` |
| Controles em pílula, com a opção ativa amarela | atendido | `app-preset.ts` (togglebutton/selectbutton) e `styles.css` (`.p-selectbutton`); confere em `/tmp/parte1r2-trips.png` ("Indo para a UTFPR" ativo em amarelo) |
| Comportamento igual ao atual | atendido | nenhum `.html` nem `.ts` de componente no diff (só a configuração de tema); 927 testes passando |
| Nada fora da Parte 1 (sem cabeçalho/navegação, ajuste por tela, Tailwind, dependência nova ou funcionalidade nova) | atendido | os três arquivos são base visual e tokens. O cabeçalho continua com o menu sanduíche nas capturas (Parte 2, ainda não feita). Nenhum `package*.json` no diff. |
| Mobile-First | atendido | não há media query nova; as capturas de 400px estão coerentes |

## Apontamentos

Nenhum.

Observação, não é apontamento: as sugestões não bloqueantes do parecer de código r1 continuam no diff. São elas: o `.p-datepicker-input` sem uso, o `:focus-visible` do togglebutton em duplicidade com o `focusRing` do preset, e os literais `12px`, `40px` e `6px`. Estilo e organização são do revisor de código, então não contam para conformidade.

Arquivos citados:
- /home/user/bora-la-utfpr/apps/web/src/styles.css
- /home/user/bora-la-utfpr/apps/web/src/app/core/theme/app-preset.ts
- /home/user/bora-la-utfpr/docs/design-tokens.md
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/my-trips/my-trips-page.html
- /home/user/bora-la-utfpr/specs/43-layout-prototipo/reviews/tarefa-01-decisoes-r1.md
- /tmp/parte1r2-trips.png, /tmp/parte1r2-signin.png

Este parecer ainda precisa ser gravado em `specs/43-layout-prototipo/reviews/tarefa-01-conformidade-r2.md`. Eu sou somente leitura e não gravei nada.
