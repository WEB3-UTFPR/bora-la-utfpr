# Parecer de Código: Tarefa 7

**Veredito:** APROVADO

Base da revisão: `git diff eb644cf69d2f5834d8d11d5430ec95dbd0750ce3`, com 5 arquivos:
- `apps/web/src/app/core/trips/trip-search.store.ts` (novo)
- `apps/web/src/app/core/trips/trip-search.store.spec.ts` (novo)
- `apps/web/src/app/features/trips/trips-page.ts`
- `apps/web/src/app/features/trips/trips-page.spec.ts`
- `apps/web/src/app/features/trips/trip-detail/trip-detail-page.spec.ts`

Rodei `npx ng test --watch=false` e passaram 12 arquivos e 100 testes. `npx ng lint` não encontrou problemas.

Pontos conferidos contra `docs/architecture.md`, sem violação:
- **Camadas (§3):** o store fica em `core/trips/` e a feature importa `core/`. `core/` não importa nenhuma feature, e o store não acessa o servidor (§2.1).
- **Padrões (§2):** o estado está em `signal`, o Service é obtido por `inject()`, e o `effect()` só grava no `localStorage`, sem calcular estado derivado. Como não há recurso para liberar, não falta limpeza.
- **Duplicação:** procurei no repositório e não existe outro uso de `localStorage`, nem outra validação de `TripDirection` ou do formato de data YYYY-MM-DD. O store reaproveita o `toLocalDateKey` que já existia.
- **Erros:** um valor salvo corrompido é descartado de propósito e coberto por 5 testes. Isso faz parte do comportamento, não esconde falha. O `setItem` não está dentro de `try`, então uma falha nele aparece no ErrorHandler e não some em silêncio.
- **Abstração:** o store não é indireção à toa. O `TripsPage` é destruído ao abrir o detalhe, então a busca precisa morar num Service de escopo `root` para sobreviver.
- **Testes:** verificam o que se vê de fora (o valor do signal, o `localStorage`, o DOM e a URL), sem depender de detalhes internos.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- **ID15 está fraco como prova para a defesa** (`trip-search.store.ts:43-46`, `trip-detail-page.ts`). O comentário e o plano dizem que o store liga "a busca e o detalhe". Mas o `TripDetailPage` não injeta o store: o "Voltar para a busca" é só um `routerLink="/trips"` (`trip-detail-page.html:2`). Hoje quem lê e grava o store são instâncias diferentes do `TripsPage`, uma depois da outra. O código está correto, mas se o ID15 for cobrado como "dois componentes sem relação conversando por um Service", vale corrigir o comentário ou o plano para não prometer mais do que entrega. Quem confere isso é o revisor de conformidade.
- **Qualquer um pode alterar `lastSearch`** (`trip-search.store.ts:51`). Ele é exposto como `WritableSignal` público, então qualquer componente pode sobrescrever a última busca. Uma alternativa é expor `lastSearch.asReadonly()` junto com um método `remember(search)`. Isso deixaria um único ponto de escrita, que hoje é o `runSearch`. Os testes que fazem `.set(...)` direto passariam a chamar o método.
- **A data só vira "hoje" quando o app abre** (`trip-search.store.ts:25-41`). A regra de trocar data passada por hoje roda apenas na criação do store. Se o app ficar aberto depois da meia-noite, voltar do detalhe preenche a tela com a data de ontem e refaz essa busca. É um caso de borda do CA9; cabe à conformidade decidir se ele entra.
- **Uma falha no `setItem` derruba o efeito** (`trip-search.store.ts:58`). Se o navegador recusar a gravação (cota cheia ou modo privado), a exceção vai para o ErrorHandler a cada nova busca. Pode valer um `try` que só registre o erro, para manter a mesma postura defensiva da leitura.

## Observações fora do escopo deste diff
- Nenhuma além das que já estão em triagem e que não repeti aqui: URL base duplicada (T2), `catchError` de `search` (T4) e instabilidade do `trip-route-map.spec` (T6). O teste novo em `trip-detail-page.spec.ts` acrescenta mais três URLs `http://localhost:3000/...` fixas, o que se soma ao apontamento T2 já em triagem.
