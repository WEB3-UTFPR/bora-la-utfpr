# Parecer de Código — Tarefa 6

**Veredito:** APROVADO

Testes: `npx ng test --watch=false` passou (11 arquivos, 87 testes). O build de testes gera `trip-route-map` como chunk lazy separado, então o `@defer` realmente separa o componente e o Leaflet. O arquivo `trip-route-map.ts` só é importado pela `TripDetailPage`, nada mais o puxa de forma eager.

## Apontamentos (bloqueiam)
Nenhum.

Conferido contra o `docs/architecture.md`:
- O componente usa `input()`/`input.required()`, `viewChild.required()`, `inject(DestroyRef)` e `afterNextRender`, e não declara `standalone`.
- O mapa é removido quando o componente é destruído.
- O componente só desenha (§2 "encapsula somente a renderização"). A rota vem do `PublicTrip` pela página, sem acesso a servidor.
- A atribuição do OSM está visível e a URL da camada é configurável (§2).
- `@defer` tem `@placeholder`/`@loading`/`@error` (§2, "estados de espera e falha").
- As versões de `leaflet` e `@types/leaflet` (esta última em devDependencies) estão fixadas no manifesto e no lock, e o Leaflet está previsto na stack.

## Sugestões (não bloqueiam)
- **Orçamento inicial (510 kB > 500 kB de aviso)**, em `apps/web/angular.json:30`. O `leaflet.css` global (cerca de 14 kB) entra no bundle inicial de todas as rotas. Isso vai contra o propósito do `@defer` ("adia conteúdo pesado", architecture §2). Mas o `plan.md` aprovado (linha 18) manda pôr o CSS no `angular.json`, então não é violação. O limite de erro (1 MB) está longe.
  - Atenção: a saída que parece óbvia, mover o CSS para o `styles` do componente, **quebra o build**. O orçamento `anyComponentStyle` tem erro em 8 kB, e o `leaflet.css` passa disso.
  - Opções para o usuário decidir:
    - (a) aceitar o aviso e registrar a decisão;
    - (b) subir o `maximumWarning` do `initial` com justificativa;
    - (c) declarar o CSS no `angular.json` com `"inject": false` e `bundleName`, e injetá-lo junto com o mapa. Ganha mais, mas cria mais mecanismo.
- **Mock inconsistente no spec da página**, em `trip-detail-page.spec.ts:9-16`. Ali, `polyline().addTo()` devolve `undefined`. Se o `afterNextRender` do mapa rodar no teste do estado `Complete`, `line.getBounds()` lança `TypeError`. O teste passa hoje sem que esse código seja exercitado. O mock é frágil: se mudar quando o hook roda, o teste quebra por um motivo alheio ao CA10. Sugestão: fazer `addTo` devolver o próprio objeto e `getBounds` devolver um valor, como no `trip-route-map.spec.ts`.
- **Rota vazia**, em `trip-route-map.ts:41`. Com `route` vazio, o `fitBounds` do Leaflet lança "Bounds are not valid". O `db.json` não traz esse caso hoje. Mas o erro aconteceria depois do `@defer` já ter carregado, então o `@error` não o pegaria. Vale avaliar um teste de borda ou uma guarda, se a spec admitir viagem sem rota.
- **Atribuição fixa**, em `trip-route-map.ts:14,39`. O `tileUrl` é configurável, mas a atribuição é sempre a do OSM. Se a URL for trocada por outro provedor, o crédito fica errado. Considere expor a atribuição junto com a URL. `OSM_TILE_URL` é exportado sem ninguém o consumir fora do arquivo.
- **Texto do erro do mapa**, em `trip-detail-page.html:36-38`. A mensagem diz "continuam abaixo", mas o bloco do mapa fica depois da `<dl>`, ou seja, as informações estão acima. O texto é literal da spec (linha 44), então isso é para o revisor de conformidade e o usuário avaliarem, não é defeito de código.
- **Texto repetido**: `@placeholder` e `@loading` usam o mesmo texto. Pode ser intencional; não há prejuízo.

## Observações fora do escopo deste diff
- O §6 do `docs/architecture.md` ainda não tem as linhas de `/trips` e `/trips/:tripId`. A §6 diz que `/` redireciona para `/vehicles` "enquanto `/trips` não existe". Deve ser atualizado ao fim da história, se não estiver previsto em outra tarefa.

Arquivos analisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-route-map/trip-route-map.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-route-map/trip-route-map.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts
- /home/user/bora-la-utfpr/apps/web/angular.json
- /home/user/bora-la-utfpr/apps/web/package.json
- /home/user/bora-la-utfpr/apps/web/src/styles.css
