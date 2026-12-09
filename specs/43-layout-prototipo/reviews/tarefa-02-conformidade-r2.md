# Parecer de Conformidade — Parte 2 (rodada 2)

**Veredito:** APROVADO

Base da revisão:
- Critérios: corpo da Issue #43 (manutenção, sem spec.md própria) e os apontamentos aceitos em `specs/43-layout-prototipo/reviews/tarefa-02-decisoes-r1.md` (itens 2, 3, 4 e 5).
- O item 1 (gaveta removida) foi recusado pelo usuário e não volta como apontamento.
- Diff: `git diff --cached`, com 12 arquivos, todos dentro do escopo da Parte 2 (componentes de `shared/layout/`, `styles.css`, `app.spec.ts` e `docs/architecture.md`). O HEAD é `772da9e` (Parte 1).
- Testes: `cd apps/web && npx ng test --watch=false` passou: 48 arquivos, 922 testes.
- Capturas conferidas: `/tmp/parte2r2-signup-mobile.png` e `/tmp/parte2r2-signup-desktop.png`.

## Critérios verificados
| Critério | Situação | Onde |
| --- | --- | --- |
| Aceito 2: indicação visual de tela ativa em "Entrar" e "Criar conta" (spec 3 CA15, `specs/3-criar-confirmar-conta/spec.md:44`: "reconhecerei quando essa tela estiver ativa") | atendido | `apps/web/src/styles.css`: as regras `.account-nav .account-link.active` (peso 700 e sublinhado de 2px) e `.account-nav .account-link-primary.active` (anel `inset 0 0 0 2px var(--color-text)`). Teste novo em `navigation.spec.ts`, "should mark "Entrar" or "Criar conta" as the active screen…", que navega para `/auth/sign-up` e `/auth/sign-in` e confere a classe `active`, o `aria-current="page"` e a exclusividade entre os dois links. Nas duas capturas, a pílula "Criar conta" aparece com o anel escuro em `/auth/sign-up` |
| Aceito 3: `architecture.md` sem "gaveta" | atendido | `docs/architecture.md:216-218`: o §3 agora descreve a barra inferior e as duas `<nav>`. A linha US02 do §6 foi atualizada, e o histórico ganhou a entrada 1.14.0 (`:545`). O `grep` por "gaveta/drawer/sanduíche" só encontra a linha do histórico, que registra a troca. Isso é correto |
| Aceito 4: mapa do Leaflet não cobre o cabeçalho nem a barra | atendido (pelo código) | `styles.css`, em `.trip-route-map`: `isolation: isolate`, com comentário. Não há teste porque o jsdom não calcula empilhamento, e não há captura de `/trips/:tripId` |
| Aceito 5: código morto `linkSelected` / `onLinkClick()` removido | atendido | `navigation.ts`: saíram o `output`, `onLinkClick()` e a emissão em `onSignOut()`. Em `navigation.html`, todos os `(click)="onLinkClick()"` foram removidos. Os dois testes da emissão também saíram. O `grep` em `apps/web/src` não acha mais `linkSelected` nem `onLinkClick` |
| #43 item 2: marca "Bora Lá" com o selo "UTFPR" | atendido | `header.html:3`; `header.spec.ts`; capturas |
| #43 item 2: barra inferior no celular só com rotas existentes | atendido | `navigation.html`; teste com os 4 `href` em `navigation.spec.ts`. A captura do celular mostra a barra sem sessão, com 3 destinos |
| "/my-trips" só com sessão | atendido | `navigation.html` (`@if (isSignedIn())`) |
| Sem funcionalidade e sem dependência nova | atendido | nada em `package.json` e nenhum destino ou serviço novo |
| Nada novo fora da Parte 2 | atendido | Em relação à rodada 1, só entraram as correções dos aceitos: as regras `.active` da conta, o `isolation` no mapa, a limpeza do `linkSelected` e o `architecture.md` |
| Suíte passando | atendido | 922/922 |

## Apontamentos

Nenhum.

## Observações (não bloqueiam)
- **Sem captura de "Entrar" ativo.** As duas capturas mostram só `/auth/sign-up`. O sublinhado de "Entrar" em `/auth/sign-in` está provado pela regra CSS e pela classe no teste, mas não visualmente. Se for para a defesa, vale uma captura de `/auth/sign-in`.
- **Sem captura do mapa.** Não há evidência visual da correção do item 4. Uma captura rolada de `/trips/:tripId` no celular fecharia esse ponto.
- **A ordem dos destinos mudou e continua assim** ("Minhas viagens" antes de "Meus veículos"). Já foi registrado na rodada 1, e nenhuma spec fixa a ordem.
- **O CA16/CA17 da spec 3 ainda descreve a gaveta.** Pela triagem, o usuário vai ajustar isso em commit próprio. Fica o lembrete para não chegar ao PR com a spec 3 divergente.

Arquivos relevantes:
- /home/user/bora-la-utfpr/apps/web/src/styles.css
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/navigation/navigation.html
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/navigation/navigation.ts
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/navigation/navigation.spec.ts
- /home/user/bora-la-utfpr/docs/architecture.md
- /home/user/bora-la-utfpr/specs/3-criar-confirmar-conta/spec.md
- /home/user/bora-la-utfpr/specs/43-layout-prototipo/reviews/tarefa-02-decisoes-r1.md
