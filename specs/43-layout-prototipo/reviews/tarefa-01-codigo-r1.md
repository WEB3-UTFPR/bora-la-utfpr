# Parecer de Código — Parte 1 (rodada 1)

**Veredito:** APONTAMENTOS

O lint e os testes passam. Os dois apontamentos abaixo bloqueiam: um quebra a cor de perigo nos botões de cancelar e o outro cria uma segunda fonte de tema, que entra em conflito com o preset que já existe.

Verificações executadas:
- `npm run lint` (raiz): "All files pass linting."
- `cd apps/web && npx ng test --watch=false`: 48 arquivos, 927 testes, todos passando.

Diff revisado: `git diff --cached`, com `apps/web/src/styles.css` (+190/−18) e `docs/design-tokens.md` (+13/−2).

## Apontamentos (bloqueiam)

1. **O seletor `.p-button.p-button-outlined` é amplo demais e tira a cor de perigo dos botões destrutivos** — `apps/web/src/styles.css:148-157`
   - A regra pinta todo botão contornado de `--color-secondary` com texto `--color-text`, qualquer que seja a `severity`.
   - Hoje existem dois botões contornados com `severity="danger"`:
     - `apps/web/src/app/features/trips/trip-detail/trip-detail-page.html:86-93` ("Cancelar viagem")
     - `apps/web/src/app/features/my-trips/my-trips-page.html:134-141` ("Cancelar")
   - **Regra violada:** em `docs/design-tokens.md:32`, o token `danger` é a cor de "erro e exclusão". O comentário da própria regra diz que ela serve ao "botão secundário", mas o seletor pega todas as severidades.
   - **Prejuízo concreto:** as duas ações que geram cancelamento (e podem gerar infração, US11) ficam iguais a "Voltar" e "Recusar". A pessoa perde o aviso visual de ação destrutiva, e qualquer botão contornado novo, de qualquer severidade, também fica cinza-azulado sem que ninguém perceba.
   - **Correção sugerida:** limitar o seletor a `.p-button-secondary.p-button-outlined`, ou de preferência usar os tokens `button.outlined.secondary.*` no preset (veja o item 2).

2. **Uma segunda fonte de tema, paralela ao `appPreset` e com valores em conflito** — `apps/web/src/styles.css:81-135`, junto com `apps/web/src/app/core/theme/app-preset.ts`
   - O repositório já personaliza o PrimeNG por `definePreset` em `core/theme/app-preset.ts`. O comentário dele diz "Values are defined once in styles.css": o preset aponta para `var(--color-*)`.
   - O diff cria um segundo mecanismo: ele sobrescreve as variáveis geradas `--p-*` em `html:root`, ganhando do `:root` injetado só pela especificidade (0,1,1 contra 0,1,0). Na prática, isso desmente o preset:
     - `app-preset.ts:30-31` define `formField.background: 'var(--color-surface)'`, e `styles.css:84` impõe `--p-form-field-background: var(--color-field)`. A linha do preset vira configuração morta.
     - `app-preset.ts` cuida do `button` (primary, danger, outlined.primary), e o CSS cuida de `button.secondary`, `button.padding` e `button.border-radius` por fora. Na tarefa seguinte não dá para saber onde mexer.
   - **Regra violada:** `revisor-codigo.md`, "duplicação de regra que já existe em outro lugar do repo". `architecture.md` §2 diz que os tokens vêm de `docs/design-tokens.md` e que o PrimeNG é o framework adotado. O ponto de personalização desse framework no projeto é o preset.
   - **Prejuízo concreto:**
     - Quem alterar `formField`, `button` ou `focusRing` no `app-preset.ts` não vê efeito nenhum, porque o CSS ganha em silêncio.
     - Os nomes `--p-*` são saída gerada pelo `@primeuix/themes`. Se um token for renomeado numa atualização, a variável fica órfã sem erro de compilação. No `definePreset`, a chave fica pelo menos num objeto que a equipe já mantém e revisa.
     - O truque de `html:root` também depende de o PrimeNG continuar injetando sem `cssLayer`. Se alguém ligar `cssLayer` nas opções, a ordem das camadas muda o resultado.
   - **Correção sugerida:** mover essas definições para o `appPreset`:
     - `semantic.colorScheme.light.formField`: background, borderColor, focusRing, padding e borderRadius;
     - `components.button`: `secondary`, `outlined.secondary` e `root.borderRadius/paddingX/paddingY`;
     - `components.togglebutton`, `components.selectbutton` e `components.checkbox`.

     O `styles.css` fica só com o que o token não cobre (min-height, layout do trilho segmentado). Isso também resolve o item 1 sem seletor global.

   Resposta direta à pergunta sobre `html:root`: tecnicamente funciona hoje (verifiquei que os nomes sobrescritos existem nos estilos do `@primeuix/styles`, por exemplo `togglebutton.content.checked.shadow`, `inputtext.filled.focus.background` e `checkbox.border.radius`, e que o `inputtext`/`select`/`textarea`/`checkbox` do Aura apontam para `form.field.*`). Mas é frágil e duplica o preset. Por isso entra como apontamento.

## Sugestões (não bloqueiam)

- **CSS morto, `.p-datepicker-input`** (`styles.css:163`): o app não usa `p-datepicker`. As datas são `<input pInputText type="date">` (`trip-form-page.html:163`, `trip-search-form.html:34`).
- **Foco do toggle redundante** (`styles.css:198-201`): o `.p-togglebutton:focus-visible` com 3px `--color-text` e offset 2px repete o `semantic.focusRing` do preset (`app-preset.ts:8-13`), que o Aura já aplica ao togglebutton pelos tokens `togglebutton.focus.ring.*`. Pode sair, ou ir para o preset se a intenção for outra.
- **Valores soltos:**
  - `12px` aparece duas vezes (`styles.css:94` e `:103`, padding vertical de campo e de botão) e não pertence à escala de espaçamento ("Uma progressão só, usada em tudo", `design-tokens.md:47`).
  - `40px` (`:184`) e `6px` (`:134`) também estão soltos.
  - Vale um token (`--control-padding-y`, `--radius-checkbox`) ou derivar de `--control-height`. O CSS anterior já tinha literais em px, então isso não bloqueia.
- **Trio repetido 15 vezes:** `border: 1px solid var(--color-border-subtle); border-radius: var(--radius-card); box-shadow: var(--shadow-card);` agora se repete em cerca de 15 regras de card ou painel. Antes era uma linha repetida, agora são três. Uma classe utilitária (`.surface-card`) ou um único seletor agrupado reduz o risco de um card ficar diferente na próxima mudança visual.
- **Contraste do campo (WCAG 1.4.11):** o fundo `--color-field` #F1F3FF sobre o card #FFFFFF dá cerca de 1,1:1, e a borda é `transparent`. Sem rótulo, o limite do campo não aparece. Todos os campos têm `<label>`, o que atenua, mas fica registrado como risco de acessibilidade a decidir com a equipe (é uma escolha do protótipo). Os demais contrastes estão bons:
  - foco `#805600` sobre branco: cerca de 6,5:1;
  - `text-muted` sobre `secondary`: cerca de 6,1:1;
  - texto sobre a opção ativa amarela: cerca de 9:1.
- **Placeholder do Aura sobre `--color-field`:** em torno de 4,3:1, perto do limite de 4,5:1. Vale conferir onde há `placeholder`.
- **`min-height: 48px` em todo `.p-button` que não é só ícone** (`styles.css:143-145`): pega também o botão de texto "Sair" do cabeçalho (`navigation.html:57`). Confira se a altura do cabeçalho mudou.
- **`docs/design-tokens.md`:**
  - `--radius-pill` aparece sem valor (`:42`); os outros tokens de forma trazem o valor.
  - A tabela "Estados de botão" (`:72-80`) não cobre o botão secundário/contornado novo nem o foco de campo (2px `#805600`), que é diferente do foco de botão (3px `#161C27`). Vale uma linha para cada estado, para a IA não inventar.

## Observações fora do escopo deste diff

- O par `outline: 3px solid var(--color-text); outline-offset: 2px;` se repete em várias regras de foco já existentes (`styles.css:77`, `:302`, `:378`, `:407`, `:712`) e poderia virar token. Candidata a Issue de manutenção.
- `app-preset.ts` define `outlined.primary`, mas não encontrei nenhum botão contornado com severidade primária nos templates. Pode ser configuração morta já existente antes deste diff.
