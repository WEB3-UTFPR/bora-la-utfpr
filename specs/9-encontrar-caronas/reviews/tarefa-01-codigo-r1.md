# Parecer de Código — Tarefa 1

**Veredito:** APROVADO

Diff revisado: `git diff 26542073857108f424dd89a467ad12454337bbf3`, com 8 arquivos, todos dentro dos "Arquivos previstos" da tarefa. Testes rodados com `npx ng test --watch=false` em `/home/user/bora-la-utfpr/apps/web`: 5 arquivos e 35 testes, todos passando. O build mostra chunks lazy separados para `trips-routes` e `trips-page`.

Pontos conferidos contra `/home/user/bora-la-utfpr/docs/architecture.md`:
- **Rotas filhas para o layout (§4, ID18):** a rota `''` usa `component: AppShell` e tem `children`. O redirect `''` → `trips` está dentro das filhas com `pathMatch: 'full'`.
- **Lazy loading por feature (§2, §4):** as duas features usam `loadChildren`, e `trips.routes.ts` usa `loadComponent`.
- **Destino inicial de `/` (§4, mapa de rotas):** agora é `/trips`, como a tabela de rotas planejadas prevê.
- **Padrões de componente:** os componentes são standalone, sem `standalone: true` e sem NgModule. O `AppShell` importa só `RouterLink`, `RouterLinkActive` e `RouterOutlet`, e não há sintaxe de controle de fluxo antiga.
- **Dependências entre pastas (§3):** nenhuma feature importa outra. `layout/` não importa features. Só o `app.routes.ts` referencia as features, e só por import dinâmico.
- **Segredos e URLs:** não há segredo nem URL de ambiente nova no código de produção. A URL `http://localhost:3000/...` aparece apenas no `app.spec.ts`, como já acontecia antes.
- **CSS:** os tokens usados (`--color-disabled`, `--color-text-muted`, `--font-heading`, `--space-*`, `--color-primary`, `--color-text`) existem em `:root` de `apps/web/src/styles.css`.
- **Testes:** o `app.spec.ts` testa o comportamento observável pelo usuário: URL final, textos e `href` dos links em `header nav a`, e o `h1` da página. Ele não depende de detalhe interno dos componentes. O `detectChanges()` + `whenStable()` acrescentado ao teste de CA4 que já existia (linhas ~69-70) é necessário porque agora a resolução do lazy load passa por uma rota pai. Não altera a asserção.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- **O cabeçalho fica dentro do `<main>`.** O `App` (`apps/web/src/app/app.html`) envolve o `<router-outlet />` em `<main class="app-shell">`, então o `<header>`/`<nav>` do `AppShell` é renderizado dentro de `<main>`. Com isso, o `<header>` não vira landmark `banner` e a navegação principal fica dentro do conteúdo principal, o que atrapalha a navegação por landmarks em leitores de tela. Uma saída é o `AppShell` ter `<header>` e `<main>` como irmãos, e o `App` deixar de usar `<main>`. Isso mexe em `app.html`, que não está na lista de arquivos previstos, então fica a cargo do usuário decidir.
- **Mesmo nome para duas coisas.** A classe CSS `.app-shell` (no `<main>` do `App`, com estilo em `styles.css` linha ~77) e o seletor/componente `app-shell` (`apps/web/src/app/layout/app-shell.ts:5`) têm o mesmo nome e são coisas diferentes. Hoje não quebra nada, porque elemento e classe não colidem, mas engana quem for mexer no layout daqui a algumas semanas.
- **Pasta `layout/` fora do §3.** `apps/web/src/app/layout/` não aparece na organização interna declarada no §3 do `architecture.md`, que lista só `core/`, `shared/` e `features/`. O `plan.md` aprovado prevê essa pasta e ela não viola nenhuma regra de dependência. Vale registrá-la no §3 quando o `architecture.md` for atualizado com esta história, para a régua continuar batendo com o código.

## Observações fora do escopo deste diff
- O §6 do `architecture.md` diz ainda: "Enquanto `/trips` não existe, a rota raiz `/` redireciona para `/vehicles`". Esta tarefa deixou essa frase desatualizada. A correção cabe à atualização de documentação desta história, ou a uma Issue de manutenção se não estiver no plano.
- O §4 do `architecture.md` diz que "rotas desconhecidas exibem página de não encontrado", e não existe rota curinga (`**`) no `app.routes.ts`. A ausência é anterior a este diff. É candidata a Issue de manutenção.
