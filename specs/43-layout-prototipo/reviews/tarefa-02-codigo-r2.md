# Parecer de Código — Parte 2 (rodada 2)

Escopo: `git diff --cached` na branch `chore/layout-prototipo` (Issue #43, Parte 2: cabeçalho e navegação). Comparei com `docs/architecture.md` e `docs/design-tokens.md`. Li antes `tarefa-02-codigo-r1.md` e `tarefa-02-decisoes-r1.md`.

Verificações que rodei:
- `npm run lint` na raiz: "All files pass linting."
- `cd apps/web && npx ng test --watch=false`: 48 arquivos e 922 testes, todos passando. O total é igual ao da rodada 1: saiu o teste de `linkSelected` e entrou o teste de CA15.

**Veredito:** APROVADO

## Conferência dos itens aceitos na triagem

**(4) Mapa do Leaflet por cima do cabeçalho e da barra: resolvido.**
- Em `apps/web/src/styles.css:646` entrou `isolation: isolate` em `.trip-route-map`, com comentário nas linhas 643-644.
- A classe está no próprio `<div #mapContainer>` que vai para `L.map(...)` (`features/trips/trip-route-map/trip-route-map.ts:20-25`). Esse elemento vira o `.leaflet-container`, que o `leaflet.css` deixa com `position: relative`.
- Com isso, os `z-index` de 200 a 1000 dos painéis e controles ficam presos dentro do mapa. No contexto raiz, o mapa disputa como camada 0, abaixo do cabeçalho (`z-index: 10`, linha 157) e da barra inferior (`z-index: 10`, linha 316).
- A correção fica no componente que causava o vazamento, sem mexer nos valores do layout. Os overlays do PrimeNG anexados ao `body` continuam por cima, como deve ser.

**(5) Código morto `linkSelected`/`onLinkClick()`: resolvido.**
- Saíram o `output`, o método, a emissão em `onSignOut()` e o import de `output` (`navigation.ts`).
- Saíram todos os `(click)="onLinkClick()"` do `navigation.html`.
- O teste de emissão foi removido. O teste de "Sair" (`navigation.spec.ts:158`) deixou de verificar o evento e continua verificando o comportamento real: `signOut` e a navegação com `state`.
- Busquei `linkSelected|onLinkClick|openMenu|menuOpen|drawerOpen` em `apps/web/src` e não sobrou nenhuma ocorrência.

**(2) Estado ativo de "Entrar"/"Criar conta" (CA15): resolvido.**
- Os links usam `routerLinkActive="active"` com `aria-current` (`navigation.html:95` e `:106`).
- O estilo está em `styles.css:287-297`: "Entrar" fica com peso 700 e sublinhado de 2px; a pílula "Criar conta" ganha um anel interno em `--color-text`. Só usa tokens de cor já existentes.
- O teste novo (`navigation.spec.ts`, "should mark 'Entrar' or 'Criar conta' as the active screen…") navega de verdade e confere a classe e o `aria-current` nos dois sentidos.

**(3) `docs/architecture.md` atualizado: resolvido.**
- O §3 não fala mais em gaveta: descreve a barra inferior fixa e as duas `<nav>`.
- A linha de `Navigation` no §6 (US02) registra "Navegação principal" e "Conta".
- O histórico ganhou a entrada 1.14.0. Não restou referência à gaveta ou ao menu sanduíche no documento.

## Problemas novos da rodada 2

Não encontrei nenhum. As mudanças da rodada são pequenas e localizadas: uma propriedade CSS, a remoção de API sem uso, duas regras de estado ativo e o texto do documento. Não aparece violação de camada, sintaxe fora do padrão (`@if`, `inject()` e signals foram mantidos), segredo no código nem teste preso a detalhe interno.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

- **Teste do CA15 preso à classe `active`.** O teste de `navigation.spec.ts` confere `classList` contendo `active`, além do `aria-current`. Hoje isso faz sentido, porque a classe é o gancho do CSS que entrega o estado visual. Se um dia o estilo passar a usar `[aria-current="page"]`, essa parte do teste perde o sentido. Fica só o registro, sem mudança agora.
- **Duas indicações na pílula ativa com foco.** Quando "Criar conta" está ativa e recebe foco por teclado, aparecem o anel interno de 2px (`styles.css:296`) e o contorno de foco de 3px (`:238`), ambos em `--color-text`. Continua compreensível, mas pode valer conferir no navegador se as duas linhas parecem uma só.

## Observações fora do escopo deste diff

- O cabeçalho do `docs/architecture.md` (linha 4) ainda diz "**Versão:** 1.1.0", enquanto o histórico já vai em 1.14.0. Isso já estava assim antes e o diff não mexeu nessa linha. Pode virar uma Issue de manutenção.

## Arquivos relevantes
- /home/user/bora-la-utfpr/apps/web/src/styles.css
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/navigation/navigation.ts
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/navigation/navigation.html
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/navigation/navigation.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-route-map/trip-route-map.ts
- /home/user/bora-la-utfpr/docs/architecture.md
- /home/user/bora-la-utfpr/specs/43-layout-prototipo/reviews/tarefa-02-codigo-r1.md
- /home/user/bora-la-utfpr/specs/43-layout-prototipo/reviews/tarefa-02-decisoes-r1.md
