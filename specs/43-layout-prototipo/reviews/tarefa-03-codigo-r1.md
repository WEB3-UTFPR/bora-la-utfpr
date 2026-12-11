# Parecer de Código — Parte 3 (rodada 1)

Escopo: `git diff --cached` na branch `chore/layout-prototipo` (Issue #43, Parte 3), com 6 arquivos: `styles.css`, `app-preset.ts`, `trips-page.html`, `trip-detail-page.html`, `trip-form-page.html` e `vehicles-page.html`. Comparei com `docs/architecture.md`, `docs/design-tokens.md` e a triagem da Parte 1 (`tarefa-01-decisoes-r1.md`). Também conferi as capturas em `/tmp/parte3-*.png`.

Verificações que rodei:
- `npm run lint` na raiz: "All files pass linting."
- `cd apps/web && npx ng test --watch=false`: 48 arquivos e 922 testes, todos passando.

**Veredito:** APONTAMENTOS (1)

## Apontamentos (bloqueiam)

1. **A linha que liga origem e destino depende do `gap` do pai e já aparece quebrada no detalhe da carona.** Linhas: `apps/web/src/styles.css:566-574` (a conta está em `:573`), com `:662-665` e `apps/web/src/app/features/trips/trip-detail/trip-detail-page.html:27-34`.
   - A regra `.trip-result-stop-origin::after, .trip-detail-stop-origin::after, .trip-form-endpoint:first-child::after` estende a linha até `bottom: calc(-1 * var(--space-sm) - 3px)`. Isso só funciona se o espaço entre origem e destino for `--space-sm`.
   - Isso vale para `.trip-result-route` e para `.trip-form-endpoints`. Já o `.trip-detail-info` usa `gap: var(--space-md)` (16px). No detalhe, a linha termina cerca de 8px antes do marcador do destino, e dá para ver isso em `/tmp/parte3-detail.png`.
   - Regra violada: o `architecture.md` não tem cláusula de CSS. O ponto é o critério de sustentabilidade do revisor: a mesma regra serve três contextos, mas tem um número fixo que só serve para dois.
   - Prejuízo concreto: o defeito já aparece hoje numa das três telas. Além disso, qualquer ajuste de espaçamento na busca ou no formulário quebra a linha de novo, sem aviso.
   - Saídas possíveis, a decidir pelo implementador: deixar o espaço numa variável local (por exemplo, `--route-gap` declarada em cada contêiner e usada no `gap` e no `calc`), ou desenhar a linha no contêiner, não no item.

## Sugestões (não bloqueiam)

**Tokens e valores soltos**
- `styles.css:599`: o `padding: var(--space-xs) 12px` da pílula usa 12px, que está fora da escala de espaçamento. O `design-tokens.md` diz "Uma progressão só, usada em tudo".
  - A etiqueta do PrimeNG ao lado (`app-preset.ts:159-161`) usa `xs`/`sm`, então as duas pílulas da mesma linha têm tamanhos diferentes (dá para ver em `/tmp/parte3-trips.png`).
  - Vale alinhar as duas. Outra saída é trocar o `.trip-result-chip` por `<p-tag severity="secondary">`, que já herda o raio do preset e evita uma segunda pílula feita à mão.
- `styles.css:1574`: `min-width: calc(var(--space-xl) * 6)` usa o token de espaçamento como unidade de largura de botão. Isso acopla a largura do botão à escala de espaçamento. Um valor nomeado é mais honesto.
- `styles.css:1119-1120`: o ícone do cartão de veículo usa `--control-height`, que o `design-tokens.md` define como "altura mínima de campo e botão". Se a altura dos controles mudar, o ícone muda junto.
- O valor 44px (área de toque) aparece em `:612-613` e `:646`, e já estava em `:244`. Fica como candidato a token, a pedir ao usuário (o `design-tokens.md` não deve ser editado à mão).
- Os números da geometria dos marcadores (`left: 2px`, `top: 3px`, `left: 7px`, `top: 17px`, em `:546-574`) são aceitáveis em pseudo-elemento. Mesmo assim, um comentário dizendo de onde vêm ajudaria.

**Duplicação**
- `styles.css:78-86` cria o grupo de estado vazio (`.trips-empty`, `.trip-detail-unavailable`, `.my-trips-empty`). No mesmo diff, `.trip-form-no-vehicle` (`:882`) e `.vehicles-empty-state` (`:1072`) passam para o mesmo visual (padding `lg`, fundo `secondary`, raio de cartão), mas com as declarações repetidas.
  - Mudar o visual do estado vazio passa a exigir três edições.
  - Dá para incluir esses dois no grupo e deixar nas regras próprias só o que difere (flex e cor).
- `styles.css:69-75`: o bloco `h1, h2` novo fica logo abaixo das regras `h1` e `h2` já existentes. Daria para juntar com elas.
  - O comentário diz "sem a margem padrão do navegador", mas a regra não zera a margem. A margem é zerada página a página (`.trips-page h1` em `:405` e `.vehicles-header h1` em `:1054`).
  - O comentário engana quem for dar manutenção. Ou ele sai, ou a margem é zerada ali, o que tem efeito global e pede conferir as outras telas.

**CSS morto**
- `styles.css:1538-1542`: com a base de `.vehicle-card` já em linha (`flex-direction` padrão) e com `align-items: center`, sobram duas declarações sem efeito no `@media (min-width: 768px)`: `flex-direction: row` e `align-items: center`. A única que faz efeito é `flex-wrap: nowrap`.
- Não encontrei classe removida do HTML que tenha deixado regra órfã.

**Seletores amplos e telas fora da lista**
- O diff também muda o visual de telas cujo HTML não está nele:
  - `/my-trips`: `.my-trips-empty`, `.my-trips-situation` virando pílula, e `.my-trips-card-info a` (`:777`).
  - `/auth/sign-in`: `:1229` e `:1283-1290`.
  - Isso é coerente com o objetivo da Parte 3, e as capturas `/tmp/parte3-my-trips.png` e `/tmp/parte3-signin.png` mostram que foram vistas. Fica o registro para a triagem: o escopo real vai além dos 4 HTML listados.
- `.trip-form-endpoint:first-child` e `:last-child` (`:561` e `:568`) dependem da posição, enquanto a busca e o detalhe usam classes explícitas (`-origin`/`-destination`). Se um item entrar entre os dois (uma parada, por exemplo), o formulário quebra e as outras telas não. Vale usar classes também no formulário.
- `.trip-search-actions > *` (`:438`) pega qualquer filho futuro. Hoje só existe um `p-button`, então não há prejuízo.
- `.vehicle-card .vehicle-form-actions` (`:1139-1149`) estiliza o cartão da lista por meio de uma classe com nome de formulário. A reutilização do nome já existia antes, e o diff passou a depender dela. Uma classe própria (`vehicle-card-actions`) evitaria que uma mudança no formulário afetasse a lista.
- `width: 100%` em `.p-button`, por contêiner, é layout e não tema. Por isso não conflita com a decisão da Parte 1 (tema do PrimeNG só no `app-preset.ts`).
- O diff não traz nenhum `--p-*`, nenhuma cor hexadecimal e nenhum `rgb()` solto. As duas entradas novas do preset (`message` e `tag`) usam só tokens.

**Acessibilidade (o que conferi e está correto)**
- Os SVG decorativos estão marcados:
  - a seta do cartão: `aria-hidden` no `span` e `focusable="false"`;
  - a seta "Voltar": `aria-hidden="true"` e `focusable="false"` no próprio `svg`;
  - o ícone do veículo: `aria-hidden` no `span`.
- Os marcadores de rota são `::before`/`::after` com `content: ''`, então o leitor de tela não os anuncia.
- `dl` no detalhe: os `<div>` em volta de cada par `dt`/`dd` são HTML válido. O grid de 2 colunas lê linha a linha na mesma ordem do DOM (Origem, Destino, Data, Horário, Vagas...). A semântica se mantém.
- Ordem de leitura na busca: `.trip-result-time { order: -1 }` (`:494-495`) mostra o horário acima da rota, mas o leitor de tela lê a rota primeiro.
  - Não há elementos focáveis dentro do cartão, e o sentido não muda, então isso não reprova (WCAG 1.3.2).
  - Se o protótipo quer o horário como primeira informação, a alternativa mais limpa é colocá-lo primeiro no DOM e tirar o `order`.
- Os contrastes novos que calculei passam:
  - `text-muted` sobre `secondary`: cerca de 6,1:1;
  - `text-muted` sobre `field`: cerca de 6,4:1;
  - a legenda "SAÍDA ÀS" sobre branco: cerca de 7,3:1.
- O link de `/my-trips` (`:777`) ficou com a cor do texto, mas mantém o sublinhado padrão, então continua distinguível (1.4.1).

## Observações fora do escopo deste diff (candidatas a correção na própria #43 ou a Issue de manutenção)

- **"Sair" amarelo sobre branco no cabeçalho reprova em contraste** (`/tmp/parte3-vehicles.png`).
  - O botão é `<p-button label="Sair" [text]="true">` em `apps/web/src/app/shared/layout/navigation/navigation.html:86`. A variante `text` não foi configurada no `app-preset.ts`, então o Aura usa a cor primária (`#F5A800`) como cor do texto.
  - #F5A800 sobre #FFFFFF dá cerca de **2,0:1**. Fica abaixo de 4,5:1 (WCAG 1.4.3 AA para texto normal) e até de 3:1.
  - Não foi introduzido por este diff: já era assim antes da #43 (`d5c67c3`) e continua assim nas Partes 1 e 2.
  - A correção é de tema, então cabe no `app-preset.ts`: definir em `components.button.colorScheme.light.text.primary` a `color` (e o `hoverColor`) como `var(--color-text)`. Hoje "Sair" é o único botão `[text]="true"` do app.
  - Como a #43 é justamente a Issue de ajuste visual, sugiro que o usuário decida se entra nela.
- **Mensagem de sucesso do PrimeNG com contraste baixo** (`/tmp/parte3-vehicles.png`, "Habilitado como motorista..."). O padrão do Aura usa texto verde-600 (cerca de #16A34A) sobre fundo verde muito claro, o que dá cerca de 3,2:1, abaixo de 4,5:1. É anterior a este diff, que só mudou o raio do `message`. A correção também iria no preset.
- `<a class="vehicles-add-link"><p-button type="button">` (`vehicles-page.html:9-11` e `:56`) põe um controle interativo dentro de outro. Já existia antes.
- O cabeçalho do `docs/architecture.md` ainda diz versão 1.1.0. Já estava registrado na Parte 2.

## Arquivos relevantes
- /home/user/bora-la-utfpr/apps/web/src/styles.css
- /home/user/bora-la-utfpr/apps/web/src/app/core/theme/app-preset.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/vehicles/vehicles-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/navigation/navigation.html
- /home/user/bora-la-utfpr/docs/design-tokens.md
- /home/user/bora-la-utfpr/specs/43-layout-prototipo/reviews/tarefa-01-decisoes-r1.md
- /tmp/parte3-detail.png, /tmp/parte3-vehicles.png, /tmp/parte3-trips.png
