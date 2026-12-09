# Parecer de Código: Issue #39 (manutenção, interceptor de erros)

**Veredito:** APROVADO

O diff segue o `docs/architecture.md`:
- **Interceptor funcional:** `HttpInterceptorFn`, registrado com `withInterceptors` (§2.1, ID23).
- **Estado em signal:** fica num Service `providedIn: 'root'`, exposto com `asReadonly()`.
- **Template:** o `AppShell` usa `@if` e `inject()`. Não acessa o servidor, só lê o estado, como o `ConnectivityService` já faz.
- **Erro não é engolido:** o interceptor repassa com `throwError`.
- **APIs de fora ficam de fora:** ViaCEP e mapas são ignorados.
- **Sem duplicação:** o `isOurApi` saiu do `auth.interceptor.ts` e virou `core/api/is-our-api.ts`, compartilhado pelos dois interceptors.
- **Sem segredo nem URL fixa no código:** só a URL fictícia dos testes.

Rodei os testes de `core/api/**`, do `auth.interceptor` e do `app-shell`: 4 arquivos, 24 testes, todos passaram. `npm run lint` não acusou nada.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- `apps/web/src/app/core/api/error.interceptor.ts:19-29`: hoje só uma resposta de sucesso (`HttpResponse`) limpa o aviso. Uma resposta 4xx (ex.: 404) também prova que o servidor está no ar, mas deixa o aviso "Servidor indisponível" na tela. Isso segue a Issue ao pé da letra ("resposta bem-sucedida"), mas pode deixar o aviso preso até a próxima resposta de sucesso. Cabe ao usuário decidir.
- `is-our-api.ts` não tem teste unitário próprio. Os casos estão cobertos só de forma indireta, pelos testes dos dois interceptors. Um `is-our-api.spec.ts` deixaria o caso `localhost:3000.evil.com` explícito.

## Observações fora do escopo deste diff
- `docs/architecture.md` §6 não tem linha para o `errorInterceptor`, o `ServerStatusService` nem o aviso do `AppShell`, e o §7 (Histórico) não registra a #39. A linha do #22 é o precedente. Atualizar se o fluxo de manutenção pedir.
