# Parecer de Conformidade — Parte 2 (rodada 1)

**Veredito:** APONTAMENTOS

Base da revisão: critérios no corpo da Issue #43 (manutenção, sem spec.md própria). Também comparei o diff com specs aprovadas anteriores e com os docs: `specs/3-criar-confirmar-conta/spec.md`, `specs/11-entrar-sair-conta/spec.md`, `docs/prd.md` e `docs/architecture.md`. Diff revisado: `git diff --cached` (10 arquivos). Testes: `cd apps/web && npx ng test --watch=false` → **48 arquivos, 922 testes, todos passando**.

## Critérios verificados
| Critério | Situação | Onde |
| --- | --- | --- |
| #43 item 2: marca "Bora Lá" com selo "UTFPR" no cabeçalho | atendido | `apps/web/src/app/shared/layout/header/header.html:3`; teste `header.spec.ts` ("Bora Lá UTFPR"); confere com `/tmp/parte2-mobile.png` e `/tmp/parte2-desktop.png` |
| #43 item 2: barra inferior no celular só com rotas que já existem (`/trips`, `/trips/new`, `/my-trips`, `/vehicles`) | atendido | `navigation.html:5,24,43,62`; `styles.css` (`.app-nav` com `position: fixed`, volta a `static` a partir do md); teste `navigation.spec.ts` confere os 4 `href` |
| "/my-trips" só aparece para quem entrou (comportamento atual) | atendido | `navigation.html:39-58` (`@if (isSignedIn())`) |
| Sem funcionalidade nova (chat, perfil, notificações etc.) | atendido | nenhum destino ou serviço novo no diff |
| Sem dependência nova | atendido | o diff não mexe em `package.json`. O `primeng/drawer` deixou de ser importado |
| Mobile-First | atendido | estilo base é o do celular; `@media` md recoloca a navegação no cabeçalho (`styles.css` ~1176-1226) |
| Indicação da rota ativa nos destinos (aria-current + visual) | atendido | `navigation.html` mantém `aria-current`; `.nav-link.active .nav-icon` (pílula amarela). Novo teste de `aria-current` em `navigation.spec.ts` |
| spec 11 CA1/CA4 ("menu" mostra primeiro nome e "Sair" / "Entrar" e "Criar conta") | atendido | `navigation.html` `nav[aria-label="Conta"]`, que fica no cabeçalho em qualquer largura; testes em `navigation.spec.ts` e `app.spec.ts:382,1016` |
| #43 "comportamento igual ao atual: suíte passando" | atendido (a suíte) / **não atendido** (o comportamento, ver apontamentos 1 e 2) | — |
| spec 3 CA15: reconhecer quando "Criar conta" está ativa (≥768px) | **não atendido (regressão visual)** | `styles.css:269-283` |
| spec 3 CA16/CA17: botão ☰ "Abrir menu" + gaveta no celular | **não atendido (removido)** | `header.html`, `app-shell.html`, `app-shell.spec.ts` |

## Apontamentos

1. **O menu sanduíche e a gaveta foram removidos, e isso contraria os CA16/CA17 da spec 3, que está aprovada. Os testes que provavam esses critérios também foram apagados.** — `apps/web/src/app/shared/layout/header/header.html:3-5`, `app-shell/app-shell.html:1,14-25`, `app-shell/app-shell.ts`, `app-shell/app-shell.spec.ts:19-100`
   Critérios violados:
   - `specs/3-criar-confirmar-conta/spec.md:45` (CA16): "quando eu tocar no botão ☰ do cabeçalho, identificado como 'Abrir menu', então uma gaveta lateral esquerda será aberta com a navegação da aplicação".
   - `:46` (CA17): "a gaveta será fechada e a aplicação navegará para `/auth/sign-up`".
   - Issue #43, "Critério de pronto": "Comportamento igual ao atual".

   Evidência:
   - O diff apaga o botão `hamburger-btn` (com `aria-label="Abrir menu"`, `aria-controls="app-drawer"` e `aria-expanded`), o `<p-drawer id="app-drawer">`, o Signal `drawerOpen` e os métodos `openDrawer`, `onDrawerHide` e `onNavigationSelected`.
   - O bloco de testes `describe('AppShell — Drawer (CA16/CA17)')` (7 testes) foi trocado por um teste que exige o oposto: `expect(compiled.querySelector('p-drawer')).toBeNull()` e `button[aria-label="Abrir menu"]` nulo.
   - A suíte passa porque os testes do critério foram removidos, não porque o critério continua atendido.
   - Uma ressalva que o usuário precisa pesar: o `git log -S"CA16"` mostra que os CA14–CA17 entraram em `52bc57f` ("plan: criar-confirmar-conta"), **depois** do commit de aprovação `2c1f8b7` ("spec: aprovada (#3)"). A própria spec diz, em `spec.md:23-26`: "Os acréscimos CA14–CA17 estão em revisão pelo usuário; o status no frontmatter registra a aprovação anterior e não representa aprovação automática destes acréscimos". Mesmo assim, a tarefa 2 do `plan.md` (`:40-42`) está marcada `[x]` como cobrindo CA16/CA17 e tem parecer APROVADO em `specs/3-criar-confirmar-conta/reviews/tarefa-02-conformidade-r1.md`. Ou seja, hoje esses critérios valem como entregues.
   - A Issue #43 pede a "barra inferior" no celular, mas não diz que o menu sanduíche sai, e ao mesmo tempo exige "comportamento igual ao atual". Na prática, o acesso a "Criar conta" no celular continua (fica direto no cabeçalho, `/tmp/parte2-mobile.png`), então o objetivo do CA17 se mantém, mas o texto do CA16/CA17 deixa de valer.
   - No `docs/prd.md` não achei nada que exija gaveta ou menu sanduíche. A única exigência ligada é "navegação por teclado" (`prd.md:387`), e os links da barra inferior são `<a routerLink>` focáveis, então a remoção **não conflita com o PRD**.
   - Decisão que cabe ao usuário: (a) aceitar a troca e ele mesmo alterar os CA16/CA17 da spec 3 (pelas regras, nenhum agente altera a spec), ou (b) manter a gaveta.

2. **"Entrar" e "Criar conta" perderam a indicação visual de tela ativa.** — `apps/web/src/styles.css:269-283`; `navigation.html:95-115`
   Critério violado: `specs/3-criar-confirmar-conta/spec.md` CA15: "encontrarei o link 'Criar conta' para `/auth/sign-up` [...] e reconhecerei quando essa tela estiver ativa".
   Evidência:
   - Antes, os dois links usavam a classe `nav-link` dentro de `.app-nav` e recebiam `.app-nav .nav-link.active` (cor primária, peso 700 e borda inferior).
   - Agora usam `account-link`, e o `styles.css` não tem nenhuma regra `.account-link.active`. O `grep -n "\.active" styles.css` só retorna `.app-nav .nav-link.active` (linhas 259, 337, 1219, 1223).
   - "Criar conta" virou uma pílula amarela fixa (`account-link-primary`), igual estando ativa ou não.
   - Em `/tmp/parte2-mobile-signedin.png`, que na verdade está em `/auth/sign-in`, nada distingue "Entrar" como tela atual.
   - O `aria-current="page"` continua sendo gerado, então a parte acessível se mantém. Só o reconhecimento visual regrediu.

3. **O `docs/architecture.md` ainda descreve a gaveta no celular.** — `docs/architecture.md:216-217`
   Critério violado: regra 4 da constituição (consultar o `architecture.md` para decisões de estrutura) e o item do método sobre termo divergente do documento de arquitetura.
   Evidência:
   - O trecho diz "`shared/layout/`: a casca comum da aplicação (`AppShell`, cabeçalho, navegação, rodapé e gaveta no celular)".
   - Com o diff, a casca não tem mais gaveta, e o documento passa a descrever uma estrutura que não existe.
   - Se o apontamento 1 for aceito como troca, o documento precisa ser atualizado nesta mesma entrega.

## Observações (não bloqueiam; para o usuário decidir)
- **Ordem dos destinos mudou.** "Meus veículos" passou para depois de "Minhas viagens" (`navigation.html:39-79`), e as expectativas de teste existentes foram ajustadas para isso (`app.spec.ts:307-311`, `navigation.spec.ts:115-119`). Nenhuma spec fixa a ordem. Mesmo assim, é uma mudança visível que a Issue não pediu.
- **A evidência visual dos 4 itens não confere com o código.** Em `/tmp/parte2-mobile-4itens.png`, o ícone de "Minhas viagens" parece uma lupa, igual ao de "Caronas". O template atual (`navigation.html:52-53`) desenha um calendário (`<rect>` + linhas). Além disso, `/tmp/parte2-mobile-signedin.png` mostra a tela de entrar, sem sessão. Convém gerar essas capturas de novo antes da defesa.
- **Larguras abaixo de 390px não foram verificadas.** No celular, o cabeçalho junta a marca, "Entrar" e a pílula "Criar conta" na mesma linha. Não há captura em 320px para mostrar que nada transborda.
- **Fica para o revisor de código, não é conformidade.** O `output` `linkSelected` e o `onLinkClick()` continuam em `navigation.ts:15-31`, mas ninguém escuta esse evento depois que a gaveta saiu.

Arquivos relevantes:
- /home/user/bora-la-utfpr/specs/3-criar-confirmar-conta/spec.md
- /home/user/bora-la-utfpr/specs/3-criar-confirmar-conta/plan.md
- /home/user/bora-la-utfpr/docs/architecture.md
- /home/user/bora-la-utfpr/apps/web/src/styles.css
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/navigation/navigation.html
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/header/header.html
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/app-shell/app-shell.html
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/app-shell/app-shell.spec.ts
