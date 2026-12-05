# Parecer de Código: Tarefa 2 (rodada 2)

**Veredito:** APROVADO

O apontamento aceito na rodada 1 (`tarefa-02-decisoes-r1.md`, item 1) foi corrigido. No código de produção, o endereço do servidor agora aparece em um só lugar: `/home/user/bora-la-utfpr/apps/web/src/app/core/api/api-base-url.ts`, como `InjectionToken` com `providedIn: 'root'`. `TripService` e `VehicleService` passaram a obter esse valor com `inject(API_BASE_URL)`, que é o padrão exigido em architecture.md §2. A busca no repositório confirmou que `localhost:3000` não aparece mais em nenhum `.ts` de produção fora do token. O token está em `core/`, de acordo com §3 ("core/: Services de dados..."), e nenhuma camada foi violada.

Testes: `npx ng test --watch=false` resultou em 13 arquivos e 103 testes, todos passando. Os dois testes novos ("API address") trocam o valor do token e conferem que os dois Services de fato o usam. Eles verificam comportamento observável (a URL requisitada), e não detalhes de implementação.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts:101`: o comentário `// TODO #22: Trocar o json-server...` continua acima de `apiBaseUrl`, e o mesmo TODO agora existe em `api-base-url.ts:6`. Como a troca de endereço passou a ser feita no token, o comentário no Service ficou redundante e pode confundir quem for fazer a migração. Ele pode ser removido, ou reescrito para tratar só do que muda no Service.
- `/home/user/bora-la-utfpr/apps/web/src/app/core/api/api-base-url.spec.ts`: o teste só repete o valor literal que a factory devolve, então protege pouco. Não chega a ser um problema, porque o comportamento importante já está coberto pelos testes "API address" dos Services.

## Observações fora do escopo deste diff
- Os testes de componentes e Services anteriores a este diff ainda escrevem `'http://localhost:3000/...'` diretamente, em dezenas de pontos: `app.spec.ts`, `features/trips/trips-page.spec.ts`, `features/trips/trip-detail/trip-detail-page.spec.ts`, `features/vehicles/vehicles-page.spec.ts`, `core/trips/trip.service.spec.ts` e `core/vehicles/vehicle.service.spec.ts`. Se o valor padrão do token mudar na E3 (#22), todos esses testes quebram juntos. Pode virar uma Issue de manutenção para que os testes usem uma constante única ou forneçam `API_BASE_URL` no TestBed.
- Ainda não existe configuração por ambiente (não há `src/environments/`). O endereço continua fixo na factory do token. Para o MVP com json-server isso é aceitável, e está marcado com o TODO #22. Na E3, os ambientes de desenvolvimento e produção (§5.3) vão exigir que esse valor venha da configuração de build.
