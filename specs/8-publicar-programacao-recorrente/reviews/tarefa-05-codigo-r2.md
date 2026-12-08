# Parecer de Código: Tarefa 5 ("Mostrar a programação publicada na busca"), rodada 2

**Veredito:** APROVADO

O diff que revisei vem de `git diff --cached` (base HEAD c1c71b4). Olhei só os três arquivos desta tarefa: `trips-page.ts` (+6), `trips-page.html` (+1/−1) e `trips-page.spec.ts` (+8). Os arquivos de `core/trips/*` ficaram de fora porque são da Tarefa 4.

A decisão aceita é a D de `tarefa-05-decisoes-r1.md`: com uma só viagem, a mensagem usa o singular "1 viagem".

O que rodei em `apps/web`:
- `npx ng test --watch=false`: 18 arquivos e 238 testes, todos passaram.
- `npx ng lint`: todos os arquivos passam.
- `npx prettier --check` nos 3 arquivos: formatação OK.

## Conferência contra o architecture.md
- **§2, padrões ("Pipes para formatação", ID4–ID9):**
  - A flexão de número é feita no template com o `I18nPluralPipe` (`trips-page.html:7`), sem lógica de formatação no TS.
  - O pipe já estava importado no componente (`trips-page.ts:2`).
  - O mapa `scheduleTripsLabel` (`trips-page.ts:117-120`) segue exatamente o padrão de `seatsLabel`: mesmo tipo `Record<string, string>`, `protected readonly`, chaves `'=1'` e `other` com `#`. Esse padrão já é usado em `trips-page.ts:111` e `trip-detail-page.ts:73`, então não aparece um segundo jeito de fazer plural no repositório.
- **Abstração e duplicação:** não há helper nem pipe novo criado para um caso só. O mapa é um dado específico desta mensagem, então não duplica nenhuma regra que já exista.
- **Camadas (§2.1):** o diff não toca em Service, estado nem navegação.
- **Testes:**
  - O teste novo (`trips-page.spec.ts:569-575`) passa pelo `openSearch` com navegação real e verifica o texto visível em `[role="status"]`. Não depende de detalhe de implementação: continuaria passando se o plural fosse feito de outro jeito.
  - O caso do plural continua coberto pelo teste que já existia ("27 viagens", `trips-page.spec.ts:519`/`557`), então os dois ramos do mapa estão testados.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- O JSDoc de `ScheduleSummary` (`trips-page.ts:29-30`) ainda descreve a mensagem como "<N> viagens até <DD/MM/AAAA>". Depois da decisão D, o texto deixou de ser sempre plural. Ajustar o comentário evita que alguém o leia como contrato. Não está nas linhas alteradas pelo diff e não causa defeito, por isso fica como sugestão.

## Observações fora do escopo deste diff
- Continuam valendo as observações da rodada 1 (`tarefa-05-codigo-r1.md`), que são candidatas a Issue de manutenção:
  - o aviso de orçamento do bundle inicial;
  - a mensagem de sucesso que reaparece ao voltar ou recarregar, tanto em "Programação publicada" quanto em "Viagem publicada!" (`trip-detail-page.ts:35-36`).

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.spec.ts

Nenhum arquivo foi alterado nesta revisão. O parecer ainda precisa ser gravado em `specs/8-publicar-programacao-recorrente/reviews/tarefa-05-codigo-r2.md` pelo fluxo.
