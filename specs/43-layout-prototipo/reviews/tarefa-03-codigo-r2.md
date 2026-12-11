# Parecer de Código — Parte 3 (rodada 2)

Escopo: `git diff --cached` na branch `chore/layout-prototipo` (Issue #43, Parte 3), com 7 arquivos. O `trips-page.spec.ts` entrou nesta rodada. Comparei com `docs/architecture.md`, `docs/design-tokens.md`, `tarefa-03-codigo-r1.md` e `tarefa-03-decisoes-r1.md`.

Verificações que rodei:
- `npm run lint` na raiz: "All files pass linting."
- `cd apps/web && npx ng test --watch=false`: 48 arquivos e 922 testes, todos passando.

**Veredito:** APROVADO

## Os três apontamentos aceitos foram corrigidos

1. **Ordem do DOM no cartão da busca: resolvido.**
   - Em `apps/web/src/app/features/trips/trips-page.html:69-96`, a ordem do DOM agora é a mesma da tela: selo `p-tag`, depois horário (`.trip-result-time`), depois rota, depois rodapé com vagas e seta.
   - O `styles.css` não tem mais nenhuma propriedade `order:`. Procurei e só aparece `border`. O comentário em `styles.css:498` ("na mesma ordem do HTML") bate com o código.
   - O teste novo (`trips-page.spec.ts:267-271`) compara a posição dos textos dentro do `textContent` do item. Ele não depende de classe nem de estrutura interna, então não fica preso a detalhe de implementação.
2. **Linha origem→destino sem gap fixo: resolvido.**
   - `styles.css:580` agora usa `bottom: calc(-1 * var(--route-gap) - 3px)`.
   - Cada um dos três contêineres declara a variável e a usa no próprio `gap`:
     - `.trip-result-route`: `:521`/`:524`, com `--space-sm`;
     - `.trip-detail-info`: `:671`/`:674`, com `--space-md`;
     - `.trip-form-endpoints`: `:951`/`:954`, com `--space-sm`.
   - Nenhum `@media` muda esses `gap` (conferi o trecho de `:1476` em diante).
   - No detalhe, origem e destino ocupam a linha toda (`.trip-detail-stop { grid-column: 1 / -1 }`), então o vão entre eles é o `row-gap`, que vem de `--route-gap`. A conta fecha.
   - No formulário, os dois `.trip-form-endpoint` são filhos diretos do `dl` (`trip-form-page.html:50-58`), então a variável chega até eles por herança.
3. **Contraste do "Sair": resolvido.**
   - `apps/web/src/app/core/theme/app-preset.ts:120-126` define `components.button.colorScheme.light.text.primary.color = 'var(--color-text)'`.
   - Conferi no Aura instalado (`@primeuix/themes` 3.1.0, `dist/aura/button/index.mjs`):
     - a variante `text.primary` só tem `hoverBackground`, `activeBackground` e `color`. Não existe `hoverColor`, então o comentário do preset está correto e não falta token;
     - o Aura declara esses tokens na raiz, com `light-dark()`, e não em `colorScheme`.
   - Também conferi no `@primeuix/styled` (`chunk-J33ABP3O.mjs`):
     - as declarações de `colorScheme.light` entram depois das da raiz, no mesmo bloco, e por isso prevalecem;
     - é o mesmo mecanismo que o `outlined`, já existente no preset, usa.
   - No hover, o texto escuro (`--color-text`) fica sobre o fundo `primary.50`, que é bem claro, então o contraste se mantém.
   - "Sair" (`navigation.html:86`) continua sendo o único `p-button` com `[text]="true"`. Os outros `[text]` do app são de `p-message`.

## Apontamentos (bloqueiam)

Nenhum. Esta rodada não trouxe nenhum `--p-*` solto, cor hexadecimal, `rgb()` ou valor de espaçamento fora da escala.

## Sugestões (não bloqueiam)

- `styles.css:580`: `var(--route-gap)` não tem valor reserva.
  - Se outro contêiner usar `.trip-*-stop` sem declarar a variável, o `calc` fica inválido e o `bottom` vira `auto`. A linha então some sem nenhum aviso.
  - `var(--route-gap, var(--space-sm))`, ou um comentário junto aos seletores avisando que a variável é obrigatória, protege o próximo uso.
- `styles.css:671-674`: no `.trip-detail-info`, que é um grid de 2 colunas, `--route-gap` também controla o espaço entre as colunas dos dados curtos (Data, Horário etc.).
  - Hoje o valor é o mesmo de antes (`--space-md`), então nada muda.
  - O nome sugere que a variável só afeta a rota. Quem a ajustar para mexer na linha vai mudar também o espaçamento do grid inteiro.
  - Separar `row-gap: var(--route-gap)` de `column-gap: var(--space-md)` deixaria isso explícito.

## Observações fora do escopo deste diff

- Nada novo além do que já foi registrado na rodada 1.

## Arquivos relevantes
- /home/user/bora-la-utfpr/apps/web/src/styles.css
- /home/user/bora-la-utfpr/apps/web/src/app/core/theme/app-preset.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/navigation/navigation.html
- /home/user/bora-la-utfpr/node_modules/@primeuix/themes/dist/aura/button/index.mjs
