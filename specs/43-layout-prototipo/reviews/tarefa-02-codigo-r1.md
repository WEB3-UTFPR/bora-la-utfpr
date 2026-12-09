# Parecer de Código — Parte 2 (rodada 1)

Escopo: `git diff --cached` na branch `chore/layout-prototipo` (Issue #43, Parte 2: cabeçalho e navegação). Comparei com `docs/architecture.md` e `docs/design-tokens.md`.

Verificações que rodei:
- `npm run lint` na raiz: "All files pass linting".
- `cd apps/web && npx ng test --watch=false`: 48 arquivos e 922 testes, todos passando.

**Veredito:** APONTAMENTOS

## Apontamentos (bloqueiam)

1. **O mapa do Leaflet vai aparecer por cima do cabeçalho fixo e da barra inferior** — `apps/web/src/styles.css:157` e `apps/web/src/styles.css:302` (com `.trip-route-map` em `apps/web/src/styles.css:629`)
   - **Causa:** o diff deixa o cabeçalho fixo no topo (`position: sticky; z-index: 10`). A barra inferior fica presa no rodapé da tela (`position: fixed; z-index: 10`), dentro do contexto de empilhamento do cabeçalho. Já o `leaflet.css`, carregado globalmente pelo `angular.json`, dá aos painéis `z-index` de 200 a 700 e aos controles (`.leaflet-top`/`.leaflet-bottom`) `z-index: 1000`. Nem `.trip-route-map` nem `.leaflet-container` criam contexto de empilhamento: não há `z-index`, `isolation` nem `position` com `z-index`.
   - **Resultado:** os painéis do mapa concorrem no contexto raiz com o cabeçalho (10) e ganham.
   - **Regra violada:** `architecture.md` §2 (o componente de mapa "encapsula somente a renderização com Leaflet", ou seja, não deveria vazar para o layout) e o contrato Mobile-First do `design-tokens.md`, em que a barra é a navegação do celular.
   - **Prejuízo concreto:** em `/trips/:tripId`, ao rolar a página, os blocos do mapa, a linha da rota e os botões de zoom passam por cima do cabeçalho. No celular também cobrem a barra inferior, e os destinos ficam escondidos e sem resposta ao toque naquela área. Antes deste diff o cabeçalho rolava junto com a página, então o problema não existia. A regressão vem deste diff. Os testes não pegam porque o jsdom não calcula empilhamento.
   - **Correção sugerida:** criar contexto próprio no contêiner do mapa, por exemplo `isolation: isolate` (ou `position: relative; z-index: 0`) em `.trip-route-map`.

2. **Código morto deixado pela remoção do drawer: o `output` `linkSelected` / `onLinkClick()` ficou sem consumidor** — `apps/web/src/app/shared/layout/navigation/navigation.ts:15`, `:21-23`, `:31`; `apps/web/src/app/shared/layout/navigation/navigation.html:11, 29, 48, 67, 100, 112`; testes em `apps/web/src/app/shared/layout/navigation/navigation.spec.ts:165` e `:230`
   - **Causa:** o único ouvinte de `(linkSelected)` era o `<app-navigation>` dentro do `<p-drawer>` no `app-shell.html`, removido neste diff. O `header.html` usa `<app-navigation class="header-nav" />` sem fazer binding. Mesmo assim, o diff copiou `(click)="onLinkClick()"` para os links reescritos e para os novos links de conta, e manteve os dois testes que confirmam a emissão.
   - **Regra violada:** "abstração criada para um caso só — indireção sem ganho" (`revisor-codigo.md`). Aqui não sobrou nenhum caso. Some-se "teste acoplado a detalhe de implementação": os testes travam um evento que não tem efeito nenhum.
   - **Prejuízo concreto:** a API pública do componente promete um evento que ninguém escuta. Quem mexer daqui a três semanas vai procurar o que fecha ao clicar, sem achar nada. Os dois testes continuam verdes protegendo comportamento inexistente e precisam ser mantidos a cada refatoração.
   - **Correção sugerida:** remover `linkSelected`, `onLinkClick()`, a emissão em `onSignOut()`, os seis `(click)` e os dois testes.

## Sugestões (não bloqueiam)

**Ordem de foco no celular.** No DOM, a `<nav>` principal vem antes da `<nav aria-label="Conta">`. No celular, o Tab sai da marca, desce para a barra inferior e depois volta ao topo para "Entrar"/"Criar conta". Não chega a ser ilógico (destinos antes da conta), mas a ordem visual e a de foco divergem (WCAG 2.4.3). Vale avaliar trocar a ordem das duas `<nav>` no template. O `justify-content: space-between` e o `flex: 1` da principal no desktop continuam funcionando.

**Foco escondido pelas barras fixas.** O cabeçalho e a barra inferior podem cobrir o elemento que recebe foco ao navegar por teclado (WCAG 2.4.11). Sugiro `scroll-padding-top`/`scroll-padding-bottom` no `html`, com `--bottom-nav-height` e a altura do cabeçalho.

**Valores fora dos tokens.** Estes valores não estão no `design-tokens.md`: `--bottom-nav-height: 72px` (`styles.css:143`), `max-width: 512px` (`:310`), `min-height: 44px`, os ícones de 22px e 18px, a pílula do ícone de 48x28, `gap: 2px`, o padding `2px`, `blur(12px)` e os 90% e 95% do `color-mix`. São de layout pontual e não mudam papel de cor, por isso não reprovo. Duas ideias:
- levar `44px` (alvo de toque mínimo) e `--bottom-nav-height` ao `design-tokens.md`;
- definir `--bottom-nav-height` em `:root`, ao lado dos outros tokens, em vez de `.app-shell`.

**`.brand-badge` usa `--text-caption` com peso 700.** O token `caption` declara peso 400. Se o protótipo pede negrito no selo, registre a variação no `design-tokens.md`.

**Nome que ficou enganoso em `app.spec.ts:383`.** `headerNav` agora aponta para o `<header>` inteiro. Renomear para `header` evita confusão. O comentário da linha 382 explica o motivo, o que já ajuda.

**`display: contents` no host (`styles.css:208`).** O uso está correto: o host `app-navigation` não tem semântica própria e as duas `<nav>` continuam no accessibility tree. O nome da classe `header-nav` é herdado de quando ela escondia a navegação. Algo como `header-nav-slot` deixaria claro que o host só desaparece como caixa.

**`::before` com `backdrop-filter`.** A abordagem está correta e o comentário explica bem por que o filtro não fica no próprio cabeçalho (ele viraria o bloco de contenção do `position: fixed`). Nada a mudar.

**Espaço reservado para a barra fixa.** O `padding-bottom` do `.app-shell` com `env(safe-area-inset-bottom)`, somado ao `box-sizing: border-box`, está correto e é zerado no `md`.

**Acessibilidade conferida e em ordem:**
- duas `<nav>` com `aria-label` distintos ("Navegação principal" e "Conta");
- `aria-current="page"` em todos os links;
- SVG com `aria-hidden="true"` e `focusable="false"`;
- rótulo visível dentro do link;
- `:focus-visible` com 3px em `--color-text` e afastamento de 2px, igual ao token de foco de botão;
- alvos de 44px nos links e 48px no "Sair", que já ganha a altura pela regra global `.p-button`.

**Testes alterados:** a qualidade é boa.
- O teste novo do `app-shell.spec.ts` garante uma única "Navegação principal", o que protege contra a duplicação que o drawer causava.
- O teste de `aria-current` em `navigation.spec.ts` verifica comportamento real.
- Os testes de ausência (sem `p-drawer`, sem botão "Abrir menu") têm pouco valor de longo prazo. Podem sair numa próxima limpeza.

**Limpeza do drawer:** sem resíduos além do item 2 acima.
- `Drawer`, `Navigation`, `signal`, `drawerOpen` e os handlers saíram do `app-shell.ts`.
- `input`/`output` saíram do `header.ts`.
- Os estilos `.hamburger-btn` e `.header-nav { display: none }` foram removidos.
- Não há outro uso de `primeng/drawer` no app.

## Observações fora do escopo deste diff

**`docs/architecture.md` §3 (linhas 216-218) desatualizado.** O texto ainda descreve `shared/layout/` com "rodapé e gaveta no celular". Com este diff a gaveta deixa de existir e no lugar entra a barra inferior. Como a arquitetura é a régua, vale atualizar o texto, nesta Issue ou numa de manutenção, conforme a decisão do usuário.

**Linha de `Navigation` no §6 (US02).** Ela pode passar a registrar as duas `<nav>`: destinos e conta.

## Arquivos relevantes
- /home/user/bora-la-utfpr/apps/web/src/styles.css
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/navigation/navigation.ts
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/navigation/navigation.html
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/navigation/navigation.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/header/header.html
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/app-shell/app-shell.html
- /home/user/bora-la-utfpr/apps/web/src/app/app.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-route-map/trip-route-map.ts
- /home/user/bora-la-utfpr/docs/architecture.md
