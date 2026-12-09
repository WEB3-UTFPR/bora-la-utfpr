# Parecer de Código — Parte 1 (rodada 2)

**Veredito:** APROVADO

Os dois apontamentos aceitos na rodada 1 foram resolvidos, e a rodada 2 não trouxe nenhum problema que bloqueie.

**Verificações executadas**
- `npm run lint` (raiz): "All files pass linting."
- `cd apps/web && npx ng test --watch=false`: 48 arquivos e 927 testes, todos passando.
- Diff revisado: `git diff --cached`, com 3 arquivos:
  - `apps/web/src/app/core/theme/app-preset.ts` (+89)
  - `apps/web/src/styles.css` (+128/−20)
  - `docs/design-tokens.md` (+19/−2)

## Verificação dos apontamentos aceitos (decisões r1)

**1. Seletor de botão contornado amplo demais: resolvido.**
- A regra agora é `.p-button-outlined.p-button-secondary:not(:disabled)` (`apps/web/src/styles.css:93-95`) e só pinta o fundo.
- Borda, cor e hover/active saíram do CSS e foram para `components.button.colorScheme.light.outlined.secondary` (`app-preset.ts:113-118`).
- Os dois botões `severity="danger"` contornados (`trip-detail-page.html:89-91`, `my-trips-page.html:136-138`) não casam mais com nenhuma regra do diff. Eles voltam ao `outlined.danger` do Aura, como era antes da #43.
- A exceção em CSS tem justificativa conferida. No `@primeuix/styles` 3.x, `.p-button-outlined { background: transparent }` é fixo, sem token. O hover/active do Aura (`.p-button-outlined.p-button-secondary:not(:disabled):hover`, especificidade 0,4,0) continua ganhando da regra nova (0,3,0), então os estados não se perdem.

**2. Segunda fonte de tema via `--p-*` em `html:root`: resolvido.**
- Não sobrou nenhum `--p-` nem `html:root` em `styles.css`.
- Tudo foi para o `definePreset`:
  - `semantic.formField`: padding e raio;
  - `semantic.colorScheme.light.formField`: fundos, bordas, sombra e `focusRing`;
  - `components.button`: root, `secondary` e `outlined.secondary`;
  - `components.togglebutton`, `components.selectbutton` e `components.checkbox`.
- `formField.background` não está mais morto: o preset agora aponta para `var(--color-field)`.

**Nomes de token conferidos contra `node_modules/@primeuix/themes` 3.1.0 (`dist/aura/*`).** Todas as chaves usadas existem no Aura:
- **Semântico `formField`:** `paddingX`, `paddingY`, `borderRadius`, `background`, `filledBackground`, `filledHoverBackground`, `filledFocusBackground`, `borderColor`, `hoverBorderColor`, `focusBorderColor`, `shadow`, `focusRing.{width,style,color,offset,shadow}`, `color`, `disabledBackground`, `disabledColor`, `invalidBorderColor`.
- **`button`:** `root.borderRadius/paddingX/paddingY/label.fontWeight`, `secondary.*` (9 chaves) e `outlined.secondary.{borderColor,color,hoverBackground,activeBackground}`.
- **`togglebutton`:** `root.{padding,borderRadius,fontWeight,background,borderColor,hoverBackground,color,hoverColor,checkedBackground,checkedBorderColor,checkedColor}` e `content.{padding,borderRadius,checkedShadow,checkedBackground}`.
- **`selectbutton`:** `root.borderRadius`.
- **`checkbox`:** `root.{borderRadius,borderColor,hoverBorderColor}`.

**Mecanismo `colorScheme.light`.** No Aura 3.1 os valores vêm planos, com `light-dark()`. Conferi no `@primeuix/styled` 1.2.0 (`getCommon`/`getComponent`) que o bloco `colorScheme.light` continua sendo emitido depois do bloco plano, então ele ganha. E o app usa `darkModeSelector: false` (`app.config.ts:30`), então não há variante escura a vazar.

**Nada órfão.** Cada variável nova de `:root` (`--color-background`, `-field`, `-secondary`, `-border-subtle`, `-focus`, `--radius-card/-control/-pill`, `--shadow-card`, `--control-height`) é consumida no `styles.css` ou no preset. Todas estão documentadas em `docs/design-tokens.md` com valor e marca "confirmado pela equipe", como ficou combinado na decisão 2.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

- **A borda do checkbox some no foco.** `app-preset.ts:155-166` define `borderColor` e `hoverBorderColor` do checkbox, mas não `focusBorderColor`. No Aura, `checkbox.focusBorderColor` aponta para `{form.field.border.color}`, que agora é `transparent` (`app-preset.ts:40`). Por isso a caixa perde a borda enquanto tem foco de teclado e fica só o fundo `--color-field` (#F1F3FF) sobre o card branco.
  - O contorno de 3px (`focus.ring`) continua lá, então o foco não fica invisível. Mas a caixa em si praticamente some no instante do foco.
  - O mesmo vale para `checkedDisabledBorderColor`.
  - Basta definir `focusBorderColor: 'var(--color-text)'` (ou `--color-text-muted`) junto das outras duas chaves.
  - Afeta `sign-in.html:52` e `cancel-reason-dialog.html:30`.
- **Raio do trilho segmentado definido duas vezes.** `styles.css:115` (`.p-selectbutton { border-radius: var(--radius-pill) }`) repete o que `app-preset.ts:153` (`selectbutton.root.borderRadius`) já gera na mesma propriedade, com a mesma especificidade (0,1,0). Quem ganha depende da ordem de injeção.
  - Hoje os valores são iguais e nada quebra. Mas é uma miniatura do problema da rodada 1: se alguém mudar um dos dois, o efeito depende de qual ganha.
  - A linha 115 pode sair.
  - O `border-radius` da linha 123 deve ficar: o Aura zera o raio de `.p-selectbutton .p-togglebutton` com especificidade maior, e nenhum token cobre isso.
- **A sombra da opção ativa está dividida entre o preset e o CSS.** O preset zera `togglebutton.content.checkedShadow` (`app-preset.ts:132`), e o CSS põe `--shadow-card` no `.p-togglebutton-checked` (`styles.css:132-134`). Os elementos são diferentes (conteúdo e raiz), então não há conflito. Ainda assim, vale um comentário de uma linha no preset dizendo que a sombra fica no CSS, para quem for mexer não achar que `checkedShadow` é o lugar.

## Observações fora do escopo deste diff

- O `outlined.danger` continua com a paleta padrão do Aura (`{red.500}`, #EF4444), e não com `--color-danger` (#BA1A1A). Isso já era assim antes da #43. Mas o botão danger sólido usa #BA1A1A e o contornado usa outro vermelho, o que contradiz `docs/design-tokens.md:32`. Candidata a Issue de manutenção, ou a entrar na Parte 2 se a equipe preferir.

**Arquivos relevantes**
- `/home/user/bora-la-utfpr/apps/web/src/app/core/theme/app-preset.ts`
- `/home/user/bora-la-utfpr/apps/web/src/styles.css`
- `/home/user/bora-la-utfpr/docs/design-tokens.md`
- `/home/user/bora-la-utfpr/specs/43-layout-prototipo/reviews/tarefa-01-codigo-r1.md`
- `/home/user/bora-la-utfpr/specs/43-layout-prototipo/reviews/tarefa-01-decisoes-r1.md`

Nenhum arquivo foi alterado nesta revisão. Este parecer ainda precisa ser gravado pelo fluxo em `specs/43-layout-prototipo/reviews/tarefa-01-codigo-r2.md`.
