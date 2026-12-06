# Parecer de Código: Tarefa 3

**Veredito:** APROVADO

Verifiquei o diff inteiro (`git diff 5afbcca17e35c89d4bb6a887633db73928fe7b82`, 11 arquivos) contra `/home/user/bora-la-utfpr/docs/architecture.md`. Rodei a suíte com `npx ng test --watch=false` em `apps/web`: 9 arquivos e 58 testes, todos passando. Nenhum arquivo foi alterado.

## Apontamentos (bloqueiam)
Nenhum.

O que conferi:
- **Camadas (§2.1 e §3):** o acesso HTTP continua só no `TripService`, em `core/trips`. `geo.ts` é composto de funções puras e fica em `core/`. A tela e o formulário não acessam o servidor. Nenhuma feature importa outra.
- **Contrato:** `TripSearchResult` existe porque está previsto nas Decisões técnicas do plano. `isNearby` usa a constante `NEARBY_LIMIT_METERS`, então o limite de 100 m (RN26) só aparece uma vez no código. A ordem crescente de distância já põe primeiro as viagens a até 100 m, sem uma segunda regra para isso.
- **Sintaxe (§2):** usa `computed()` para o rótulo derivado, `@if` dentro de `@for` com `track`, `inject()` e signals. O `p-tag` vem do PrimeNG 21, que já está na stack.
- **Duplicação:** procurei `haversine`, `EARTH_RADIUS` e `toRadians` em `apps/web/src`. Só aparecem em `geo.ts`.
- **Segredos:** não há segredo novo nem URL de ambiente nova. A URL base duplicada não foi repetida aqui, como você pediu.

## Sugestões (não bloqueiam)
- `apps/web/src/app/core/trips/trip.service.ts`, linhas 62-64 (`search`): cada busca faz um `GET /places/:id` a mais, mas a tela já tem a lista de lugares vinda de `getPlaces()`. Não fere nenhuma regra, porque a requisição fica dentro do Service. O custo é uma requisição por busca e mais um ponto de falha no `forkJoin`: um `placeId` inexistente gera 404, e a busca inteira falha. Vale conferir se a T4 (vazio/erro) cobre esse caso.
- `apps/web/src/app/core/trips/geo.spec.ts`, último `it`: o teste `NEARBY_LIMIT_METERS toBe(100)` só confere o valor de uma constante. Quem garante de fato a regra do limite é o teste de `trip.service.spec.ts` com 99 m e 102 m. Este pode sair sem perder cobertura.
- `apps/web/src/app/core/trips/geo.ts`, `closestPointOnSegment`: a projeção plana usa o cosseno da latitude do ponto. Isso basta na escala de uma cidade, e o comentário avisa. Só fica o registro de que a função não serve para rotas longas.

## Observações fora do escopo deste diff
- `apps/web/src/app/features/trips/trips-page.ts`, `onSearch()`: o `subscribe` não trata erro, e o código não foi alterado neste diff. Segundo o despacho, o tratamento de erro é da T4. Se a T4 não cobrir, isso vira Issue de manutenção, já que contraria a §2.1 (Respostas e erros).
