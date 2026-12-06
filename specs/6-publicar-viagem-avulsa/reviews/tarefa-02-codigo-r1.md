# Parecer de Código — Tarefa 2

**Veredito:** APONTAMENTOS

Testes: `npx ng test --watch=false` passou, com 14 arquivos e 130 testes verdes.

## Apontamentos (bloqueiam)
1. **A falha ao carregar os pontos do mapa é tratada como se todo erro já viesse normalizado, e não há como tentar de novo.** — `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:162-165`
   ```ts
   catchError((error: TripServiceError) => {
     this.placesError.set(error);
     return of([] as Place[]);
   }),
   ```
   Regra violada: architecture §2.1, "Respostas e erros": a interface "mostra a mensagem e permite nova tentativa quando aplicável". O `TripService` repassa sem tradução todo erro que não seja `HttpErrorResponse` (veja `translateHttpError` em `core/trips/trip.service.ts`). O repositório já resolve esse mesmo caso, para o mesmo `getPlaces()`, em `features/trips/trips-page.ts:55-66,139`: `toAlert(error, UNEXPECTED_PLACES_ERROR_MESSAGE)` mais o `placesReload` para "Tentar novamente".
   Prejuízo concreto:
   (a) Um erro interno, como um `TypeError`, aparece para a pessoa com a mensagem técnica do JS. Se o valor lançado não tiver `message`, `placesErrorMessage` vira `null` e a falha some sem aviso: a lista fica vazia e nada é mostrado.
   (b) Com `take(1)` e o `catchError`, o fluxo termina. A lista fica vazia de vez, e como `placeId` é obrigatório, o formulário nunca fica válido. A única saída é recarregar a página.

## Sugestões (não bloqueiam)
- **Teste do botão "Publicar" que não consegue falhar** — `trip-form-page.ts:179-184` e `trip-form-page.spec.ts:334`. Nesta tarefa ninguém preenche `route`, então `isPublishDisabled()` fica sempre `true`. O teste "keep Publicar disabled while the form has an error" passaria mesmo sem nenhuma validação ligada ao botão. Hoje só a linha `tripForm.valid === false` prova algo. Vale reforçar o teste na T4, quando a rota existir, com o caso "rota calculada + erro de campo → desabilitado". Isso também toca o revisor de conformidade (CA5).
- **Campus filtrado pelo nome exibido** — `trip-form-page.ts:161`: `place.name !== CAMPUS_NAME`. Se o nome no `db.json` mudar (acento, "Câmpus"), o campus volta a aparecer como opção sem que nenhum teste de produção perceba. O `id` estável (`place-utfpr`) é uma chave mais segura. Esta sugestão é sobre o critério do filtro, não sobre onde a constante mora, que já foi registrado na T1.
- **A regra "saída depois de agora" só é conferida quando um valor muda** — `trip-form-page.ts:90`. O validador lê `Date.now()`, mas só roda quando algum campo muda. Um formulário preenchido para daqui a 1 minuto continua válido depois que esse horário passa. Convém conferir de novo no envio (T de publicação) e, na E3, no Supabase, como o §2.1 já prevê.
- **Stub de `matchMedia` repetido** em `trip-form-page.spec.ts:118` e `:259`. Um helper local no spec evita que os dois divirjam.
- `requiredText` e `seatsWithinCapacity` repetem o padrão "trim → required" e "inteiro entre 1 e N" de `features/vehicles/vehicle-form/vehicle-form.ts:31-75`. São poucas linhas e o domínio é diferente, então extrair agora seria indireção prematura. Se aparecer um terceiro formulário com essas regras, vale extrair para `shared/`.

## Observações fora do escopo deste diff
- Nenhuma nova. (Os padrões já usados, como `formEvents` com `toSignal(form.events)` e `inject()`, seguem o `vehicle-form.ts`. Os templates usam `@if` e os Services são acessados por `inject()`, conforme o §2.)

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/styles.css
Referência do padrão existente: /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.ts
