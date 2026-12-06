# Parecer de Código: Tarefa 4 (rodada 2)

**Veredito:** APROVADO

A T4 não tinha apontamento de código no r1. A decisão aceita, que veio de uma observação da conformidade, pedia trocar o "Tente novamente" vago por uma ação pequena. Revisei o diff do stage (base 5b4ed76) e a suíte passou: 16 arquivos e 182 testes. Não alterei nenhum arquivo.

**Decisão 1 r1 (mensagem genérica da rota): aplicada.**
- `UNEXPECTED_ROUTE_ERROR_MESSAGE` agora diz `'Algo deu errado ao calcular a rota. Escolha o ponto de novo e toque em "Calcular rota".'`, e um teste fixa esse texto.
- O teste do defeito na tela agora faz `vi.spyOn(RouteService, 'calculateRoute')` e devolve um `Error`, em vez de `flush(null)`. Também verifica `handleError` com o próprio defeito e o texto do alerta. Isso resolve a sugestão r1 sobre o acoplamento à quebra da conversão.
- Em `apps/web/src/app/core/trips/route.service.spec.ts`, o teste do service também passou a injetar o defeito pelo `HttpClient.get`. Ele verifica `toBe(defect)` e que o erro não vira `ROUTE_FAILED`.

**Defeito novo:** não encontrei nenhum. A troca é só de texto, e o fluxo de cálculo da rota não mudou.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)
- **A ação pedida inclui um passo desnecessário.** A mensagem manda escolher o ponto de novo. Mas o teste do defeito mostra que "Calcular rota" continua habilitado sem trocar nada (`routeButton(compiled).disabled === false`). Não é problema de código. Fica para o revisor de conformidade ver se o texto deveria ser só "toque em 'Calcular rota' de novo".
- **O spy de `HttpClient.get` no `route.service.spec.ts` também intercepta a segunda chamada do `forkJoin` (campus).** O teste segue correto. A mesma observação da T3 sobre o acoplamento ao método do `HttpClient` vale aqui.

## Observações fora do escopo deste diff
- Nenhuma nova.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/route.service.spec.ts
