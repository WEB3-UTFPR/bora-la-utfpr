# Parecer de Conformidade — Parte 1 (rodada 1)

**Veredito:** APONTAMENTOS

Revisei só a Parte 1. Fonte dos critérios: corpo da Issue #43, item 1 e "Critério de pronto". Diff staged: `apps/web/src/styles.css` (+190/-18) e `docs/design-tokens.md` (+13/-2).

Testes: `npx ng test --watch=false` passou, com 48 arquivos e 927 testes. Também rodei `ng lint`: "All files pass linting".

## Critérios verificados
| Critério (da Issue #43, parte 1) | Situação | Onde |
| --- | --- | --- |
| Fundo azulado claro do protótipo | atendido | `apps/web/src/styles.css:13` (`--color-background`), `:47` (`body`) |
| Cartões arredondados com borda sutil e sombra | atendido | `styles.css`, em todos os painéis e cards (`.trip-search-form`, `.trip-result`, `.sign-in-form`, `.vehicle-card` etc.: `--radius-card`, `--shadow-card`, `--color-border-subtle`) |
| Botões no estilo do protótipo (primário amarelo, secundário claro, altura de 48px) | atendido, com uma exceção (apontamento 1) | `styles.css:81-112`, `:143-157` |
| Campos com fundo azulado, sem borda dura, cantos de 12px e 48px de altura | atendido | `styles.css:81-98` (`--p-form-field-*`), `:159-171`. Confere com `/tmp/parte1-signin.png` |
| Controles em pílula (escolha segmentada, opção ativa amarela) | atendido | `styles.css:113-128`, `:173-201`. Confere com `/tmp/parte1-trips.png` e o "Indo p/ UTFPR" do protótipo |
| Seguir `docs/design-tokens.md` | atendido em parte (apontamento 2) | as cores existentes (primary, text, danger, disabled) foram mantidas e o resto usa tokens novos |
| Comportamento igual ao atual, sem mudar HTML/TS/textos | atendido | o diff staged não toca `.html` nem `.ts`, e os 927 testes passam |
| Sem funcionalidade nova | atendido | só CSS e documentação |
| Sem Tailwind e sem dependência nova | atendido | nenhum `package*.json` no diff e nenhuma classe utilitária ou CDN |
| Mobile-First | atendido | não há media query nova. As regras são de base (celular), e as capturas de 400px estão coerentes |
| Visual próximo do protótipo | atendido para a Parte 1 | o fundo, os cartões, os campos e a pílula batem com `buscar_caronas` e `autentica_o_acesso`. Cabeçalho, barra inferior e ajuste das telas ficam para as Partes 2 e 3, que não avaliei |

## Apontamentos
1. **O botão "Cancelar" de exclusão perde a cor de perigo** — `apps/web/src/styles.css:148-157`
   Critério violado: "comportamento igual ao atual" (Issue #43, Critério de pronto) e o papel do token `danger` em `docs/design-tokens.md` ("erro e exclusão").
   Evidência: a regra nova `.p-button.p-button-outlined:not(:disabled) { background: var(--color-secondary); border-color: var(--color-secondary); color: var(--color-text); }` vale para qualquer botão contornado, seja qual for o `severity`. Em `apps/web/src/features/my-trips/my-trips-page.html:134-141`, o botão "Cancelar" tem `severity="danger"` e `[outlined]="true"`. Com a regra, ele passa a ter fundo azulado e texto escuro, igual ao "Recusar" secundário logo acima (`:122-129`). Hoje ele aparece contornado em vermelho. Com isso, a ação destrutiva deixa de ser sinalizada como perigo, e a mudança vai além do que a Parte 1 pede. Nenhum teste pega isso porque a suíte não verifica estilo. Os outros botões `danger` (`vehicles-page.html:83` e `trip-detail-page.html:90`) não são contornados e não são afetados.

2. **`docs/design-tokens.md` foi editado à mão, com tokens novos que a equipe não confirmou** — `docs/design-tokens.md:35-43`
   Critério violado: "seguindo os tokens" (Issue #43, item 1). O próprio documento diz no topo: "Não preencha na mão: rode `/utf-design`". A Issue também afirma que "as cores e fontes do protótipo já são as do `docs/design-tokens.md`".
   Evidência: o diff cria cinco cores (`background #F9F9FF`, `field #F1F3FF`, `secondary #E9EDFE`, `border-subtle #DEE2F2`, `focus #805600`) e os tokens de forma (`--radius-card`, `--radius-control`, `--radius-pill`, `--shadow-card`, `--control-height`). Eles não passaram pelo `/utf-design` e não têm a marca "confirmado pela equipe", que todos os tokens anteriores têm. Na prática, a implementação não seguiu os tokens que existiam: ampliou o documento para caber nela. Talvez os valores estejam certos, porque batem com o protótipo. O problema é o caminho, e a decisão de aceitar esses tokens, ou de rodar `/utf-design` para oficializá-los, é sua na triagem.

Fora desta rodada, sem apontamento: o cabeçalho com menu sanduíche e a falta de barra inferior (Parte 2), além do ajuste fino de cada tela (Parte 3).

Arquivos citados:
- /home/user/bora-la-utfpr/apps/web/src/styles.css
- /home/user/bora-la-utfpr/docs/design-tokens.md
- /home/user/bora-la-utfpr/apps/web/src/app/features/my-trips/my-trips-page.html
- /tmp/parte1-trips.png e /tmp/parte1-signin.png (resultado), /tmp/stitch/stitch_bora_l_utfpr_web_app/buscar_caronas_bora_l_utfpr/screen.png e .../autentica_o_acesso_bora_l_utfpr/screen.png (referência)

Este parecer ainda precisa ser gravado em `tarefa-<NN>-conformidade-r1.md`. Como é tarefa de manutenção e não tem pasta `specs/`, o fluxo e o usuário decidem onde ele fica.
