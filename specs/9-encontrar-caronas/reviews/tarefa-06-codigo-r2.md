# Parecer de Código: Tarefa 6, rodada 2

**Veredito:** APROVADO

Revisei o diff `git diff 27b5504b7f8a38c013b879cced87d10b995ad9ad`, que mexe em 3 arquivos (+73/-29), tendo o `docs/architecture.md` como régua. Rodei `npx ng test --watch=false` três vezes seguidas: nas três, 13 de 13 arquivos e 108 de 108 testes passaram, sem nenhuma falha intermitente.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- **O mock do Leaflet está copiado nos dois specs.** São cerca de 30 linhas idênticas em `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-route-map/trip-route-map.spec.ts:11-38` e `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.spec.ts:17-44`, dentro do `vi.hoisted`.
  - **Por que importa:** com o `if (!registry[key])`, só vale a cópia do arquivo que o Vitest carregar primeiro. A outra é ignorada sem aviso. Se alguém editar só uma das cópias, o resultado volta a depender da ordem dos arquivos, que é o mesmo defeito corrigido nesta rodada. O comentário nos dois arquivos explica isso, o que reduz o risco.
  - **Alternativa:** um módulo de teste compartilhado (por exemplo, `testing/leaflet.mock.ts`) carregado com `vi.mock('leaflet', () => import('…/leaflet.mock'))`. Assim a fonte fica única e o `globalThis` provavelmente deixa de ser necessário, já que o cache de módulos é compartilhado com `isolate: false`. Isso não reprova porque o código atual funciona e está documentado.
- **Tipo do mock repetido.** O tipo do `as {...}` aparece por extenso nas duas cópias. Uma interface nomeada no mesmo módulo compartilhado resolveria isso junto com o item acima.

## Conferência dos itens aceitos na r1
1. **Teste instável do mapa:** corrigido.
   - Os dois specs agora usam a mesma instância de mock pela chave `Symbol.for('bora-la-utfpr/leaflet-mock')`.
   - O `beforeEach` do `trip-route-map.spec.ts` deixou de refazer os `mockReturnValue`. Isso está correto, porque as implementações agora vêm do próprio `vi.fn(impl)` e o `vi.clearAllMocks()` limpa só o histórico de chamadas.
   - O `trip-detail-page.spec.ts` não faz asserção sobre as chamadas do mock, então não há interferência entre os arquivos.
   - O `app.spec.ts` carrega as rotas, mas só navega para `/trips` e `/vehicles`. Ele não chega ao detalhe da viagem e por isso não carrega o `TripRouteMap`.
2. **Texto da mensagem de mapa:** `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.html:37` e a constante `MAP_FAILED_MESSAGE` do spec trazem o texto novo, "Não foi possível carregar o mapa. As informações da viagem continuam disponíveis.". O bloco `@defer` / `@placeholder` / `@error` continua como manda a §2 do architecture.md.

## Observações fora do escopo deste diff
- Nenhuma.
