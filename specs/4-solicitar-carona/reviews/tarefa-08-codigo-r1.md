# Parecer de Código: Tarefa 8, rodada 1

**Issue:** #4, solicitar carona
**Tarefa:** 8, "Minhas viagens": meus pedidos (passageiro)
**Régua:** `docs/architecture.md`
**Diff revisado:** `git diff --cached HEAD -- apps` (4 arquivos: `my-trips-page.ts`, `my-trips-page.html`, `my-trips-page.spec.ts` e `app.spec.ts`, este último autorizado no plano)

**Veredito:** APROVADO

## Verificações executadas

- Suíte inteira (`npx ng test --watch=false`): 38 arquivos e 740 testes, todos passando.
- Lint (`npx ng lint`): "All files pass linting."

## Apontamentos (bloqueiam)

Nenhum.

Foi conferido contra o `architecture.md`:

- **Camada de dados (§2.1).** A tela só fala com o `RideService` (`listMyRequests`, `confirm`, `refuse`), obtido por `inject()`. Não há `HttpClient`, URL nem formato do json-server no componente.
- **Respostas e erros (§2.1).** O erro normalizado (`isRideServiceError`) mostra a própria `message`. Um defeito interno vai para o `ErrorHandler` com mensagem genérica e "Tentar novamente", e nenhuma falha é engolida. `RIDE_FAILED` mantém a lista como estava. Os demais códigos recarregam a lista para mostrar a situação atual.
- **Assíncrono e reativo (§2.1).** RxJS fica na carga e a tela consome Signals. `toSignal`/`toObservable` ficam na fronteira, `switchMap` descarta a consulta anterior e `takeUntilDestroyed` cuida da limpeza.
- **Padrões de sintaxe (§2).** O template usa `@if` / `@else if`, `@for` com `track request.id` e `DatePipe` para a data. O estado fica em `signal`/`computed`, o componente é standalone e não declara `standalone: true`.
- **Estrutura (§3).** A mudança fica em `features/my-trips/` e importa só de `core/`. Nenhuma feature importa outra.
- **Segredos.** Não há URL de ambiente nem chave no código de produção. A URL `http://localhost:3000` aparece só no `app.spec.ts`, como os testes já existentes.
- **Abstração.** `run`, `loadRequests`, `loadedRequests`, `loadFailure` e `actionError` atendem exatamente dois usos cada: motorista e passageiro. Elas substituem código que, sem isso, seria duplicado, então não são indireção sem ganho.
- **Duplicação.** A tabela de rótulos de situação (`SITUATION_LABELS`) foi unificada em vez de copiada. A regra do cancelamento automático continua só no `RideService` (`ride.service.ts:453`), e a tela apenas a exibe.
- **Testes.** Localizam os elementos pelo título da seção (`aria-labelledby`), pelo rótulo do botão e por `role="alert"`, não por classes nem por membros protegidos. Por isso não quebram numa refatoração interna. O caso "keep the driver actions independent" prova que os dois fluxos não se bloqueiam. A mudança em `app.spec.ts` se limita ao que a tarefa autorizou: responder a nova consulta `rideRequests?passengerId=` e conferir o estado vazio.

## Sugestões (não bloqueiam)

- **Texto do cancelamento automático direto no template** (`apps/web/src/app/features/my-trips/my-trips-page.html:76-80`). A frase "Outra reserva sua no mesmo horário foi confirmada. Sem punição." está escrita no HTML. As demais mensagens da página são constantes exportadas no `.ts` (`EMPTY_MY_REQUESTS_MESSAGE`, `UNEXPECTED_*`) e reaproveitadas pelo teste. Seguir o mesmo padrão evita que o texto e o teste divirjam.
  Para o revisor de conformidade: essa frase não está na tabela "Mensagens exibidas" da spec. A spec só diz, em geral, que nenhuma situação gera punição.
- **Cartão de pedido repetido nas duas seções** (`my-trips-page.html`, os blocos `<li class="my-trips-card">`). Os dois blocos repetem as mesmas linhas de informação: pessoa, trecho, saída e situação. Se uma terceira lista aparecer (por exemplo, na US10 ou US13), vale extrair um componente de apresentação em `features/my-trips/`, com `input()` para o resumo e `@if` / `ng-content` para as ações. Com duas ocorrências, manter como está é aceitável.
- **`run` com cinco parâmetros posicionais** (`apps/web/src/app/features/my-trips/my-trips-page.ts`, método `run`). Funciona e está documentado. Se ganhar mais uma variação, um objeto de opções (`{ state, unexpectedMessage, reload }`) deixaria cada chamada mais fácil de ler.
- **`styles.css`**, previsto no plano, não foi tocado. A nova seção reaproveita as classes `my-trips-*` existentes, então não falta nada. Fica registrado apenas para conferência do plano.

## Observações fora do escopo deste diff

- **Rótulo "Aguardando sua confirmação" na seção do motorista.** O mesmo rótulo aparece em "Pedidos recebidos", onde quem lê é o motorista e o "sua" não se aplica a ele. A tabela de rótulos é anterior a esta tarefa: o diff só a renomeou de `RECEIVED_SITUATION_LABELS` para `SITUATION_LABELS`, sem mudar o texto. É candidata a ajuste de texto, a decidir com a spec (a tabela "Situações de um pedido" usa esse nome único) ou como Issue de manutenção.
