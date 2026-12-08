# Parecer de Código: Tarefa 5

**Veredito:** APONTAMENTOS

Revisei o diff do stage (`git diff --cached`, base e50edb1) usando `docs/architecture.md` como régua. Rodei `cd apps/web && npx ng test --watch=false`: os 16 arquivos e os 173 testes passaram. Não alterei nenhum arquivo e não rodei o lint, porque o despacho só autoriza diff e testes.

O diff segue a arquitetura nos pontos centrais:
- **Camadas (§2.1, ID15):** a tela publica só pelo `TripService.publishTrip`, e o `HttpClient` fica no service. A URL vem do `API_BASE_URL`, e o formato do json-server (`TripRecord`, `toNewRecord`) não sai de `trip.service.ts`.
- **Erros (§2.1):** o erro normalizado é `{ code: 'PUBLISH_FAILED', message }`. O `catchError` vem antes do `map`, e na tela o defeito inesperado vai para o `ErrorHandler`.
- **Assinatura:** tem `takeUntilDestroyed(this.destroyRef)`, como sugeri na T4.
- **Estado e template:** signals (`publishStatus`, `publishError`), `computed` e `@if`.
- **Marcadores da E3:** `TODO #22` e `TODO #11` estão presentes.

## Apontamentos (bloqueiam)

1. **Um teste novo volta a exigir `TypeError`.** Fica em `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.spec.ts:484-490`, no teste "should let an error that is not HTTP pass through untouched, not disguised as PUBLISH_FAILED".
   É o mesmo problema que já está em triagem na T3, agora em código novo. O teste faz `flush(null)` e exige `toBeInstanceOf(TypeError)`. Na prática, isso obriga `toPublicTrip` a ler `record.id` sem checar se a resposta é nula.
   - Regra violada: "teste acoplado a detalhe de implementação, que quebra em qualquer refatoração" (critério do revisor). O que importa é que um erro fora do HTTP não vire `PUBLISH_FAILED`, e não o tipo exato da exceção.
   - Prejuízo concreto: uma refatoração defensiva e legítima quebra o teste sem piorar nada. Exemplos: validar a resposta do `POST` ou, na E3, tratar o retorno vazio do Supabase como falha. O teste ainda empurra a equipe a manter o crash.
   - A triagem da T3 vale para os dois casos. Prova o mesmo ponto sem esse acoplamento: verificar que o erro **não** é igual a `{ code: 'PUBLISH_FAILED', ... }`, ou injetar um defeito que não dependa da forma da conversão.

## Sugestões (não bloqueiam)

- **O guard de erro por referência aparece de novo, em `isPublishFailedError`.** Fica em `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts:94-96`, com `return error === PUBLISH_FAILED_ERROR`.
  - É o mesmo item da T3 (`isAddressServiceError`), que está em triagem. Mantive como sugestão, com a mesma calibragem da T3.
  - Prejuízo: um stub de `TripService` que devolva `{ code: 'PUBLISH_FAILED', message }`, ou uma reescrita na E3 que monte o erro na hora, cai no ramo de defeito. A tela passaria a mostrar a mensagem genérica e a reportar ao `ErrorHandler`.
  - O `isTripServiceError` de `trips-page.ts:34` já confere a forma. Agora são dois guards diferentes para o mesmo `TripServiceError`.
- **A navegação depois de publicar descarta o resultado.** Fica em `trip-form-page.ts:366`, com `void this.router.navigateByUrl(...)`.
  - Depois do `POST`, `publishStatus` vira `'published'` e nunca volta, o que está certo para evitar uma publicação duplicada.
  - Mas a rota `:tripId` é lazy (`trips.routes.ts`). Se a conexão cair entre o `POST` e o carregamento do chunk de `TripDetailPage`, um cenário plausível no CA7, a navegação falha. A viagem já está salva, o botão fica desabilitado para sempre e a pessoa não vê nenhuma mensagem.
  - O `provideBrowserGlobalErrorListeners` registra a rejeição, então a falha não fica invisível para o desenvolvedor, só para a pessoa usuária.
  - Tratar o `false` ou a rejeição com um aviso (por exemplo, "Viagem publicada" com um link para o detalhe) fecharia esse buraco.
- **A regra "data + hora locais → instante" existe em dois lugares.** Está no validador da tela (`trip-form-page.ts:135`, `new Date(\`${date}T${time}\`)`) e em `toNewRecord` (`trip.service.ts:119`). Se um dia o fuso for fixado em `America/Sao_Paulo` em um só dos lados, o validador de "saída no futuro" e o `departureAt` gravado passam a divergir. Uma função única em `core/trips/`, ao lado de `toLocalDateKey`, resolve.
- **`offeredSeats: offeredSeats ?? 0`** (`trip-form-page.ts:359`). O `?? 0` só existe para satisfazer o tipo. Se o validador deixar passar um `null` por alguma regressão, a viagem é gravada com 0 vagas. Ela some da busca (`isAvailable` exige `> 0`) e a falha fica silenciosa. Uma asserção explícita, ou deixar o tipo do controle não nulo, deixaria a falha à vista.
- **`trip.service.ts` importa `ACTIVE_DEMO_USER_ID` de `core/vehicles/vehicle.service.ts`.** A arquitetura permite (core importa core), mas o serviço de viagens passa a depender do serviço de veículos só por causa de uma constante de sessão. Até o `AuthService` do #11, essa constante ficaria mais neutra fora de `vehicle.service.ts`, por exemplo em `core/auth/`.
- **O spec da tela repete literais do service.** Em `trip-form-page.spec.ts:682`, `PUBLISH_FAILED_MESSAGE` é redefinido como string, embora o service exporte a constante e o `trip.service.spec.ts` já fixe o texto. O mesmo acontece com `CAMPUS_NAME` na linha 22, que é anterior ao diff. Importar as constantes evita manter o mesmo texto em dois lugares.
- **Um teste de integração do service está no spec da tela.** O teste "should publish a trip that the search of US07 finds for anyone" (`trip-form-page.spec.ts:749`) exercita `TripService.search` dentro do spec da página. A prova é válida (o plano pede), mas o lugar natural é `trip.service.spec.ts`: publicar, depois buscar, sem montar a tela. Hoje, uma mudança no setup da página quebra uma prova que não tem nada a ver com ela.

## Observações fora do escopo deste diff

- `trip.service.spec.ts:281-296` já tinha, desde a US07, um teste que exige `toBeInstanceOf(TypeError)` no `getPublicTrip`. Se a triagem aceitar o apontamento 1, vale incluir esse teste na mesma Issue de manutenção.
- O `CAMPUS_NAME` mudou de `trip-form-page.ts` para `trip.service.ts`, mas a tela continua filtrando os locais por nome (`trip-form-page.ts:206`). Esse é o item "campus reconhecido por nome em vez de id", já em triagem, e não o repeti. No código novo, o nome serve só para gravar `origin`/`destination` como texto, que é o formato dos registros. Não é um caso de reconhecer o campus.
- Os guards de erro continuam espalhados. Hoje são `isTripServiceError` (privado em `trips-page.ts`), `isAddressServiceError`, `isRouteServiceError`, `isPublishFailedError` e o cast de `vehicles-page.ts`. Isso reforça a Issue de manutenção sugerida na T3: um guard único em `core/` para o contrato `{ code, message }` do §2.1.

Arquivos revisados:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.model.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.html`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts`
