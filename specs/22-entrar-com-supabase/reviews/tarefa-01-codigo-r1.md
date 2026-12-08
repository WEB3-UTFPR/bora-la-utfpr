# Parecer de Código: Tarefa 1

**Veredito:** APROVADO

Revisei o diff com `git diff --cached a1119288...`, sem o `package-lock.json`, contra `docs/architecture.md` e `.agents/rules/01-angular-strict-rules.md`. Os 2 arquivos de teste da tarefa passam: 10 de 10.

## Apontamentos (bloqueiam)
Nenhum.

O que conferi:
- **Injeção e tipagem:** usam `inject()` e não há `any`.
- **Dependência:** `@supabase/supabase-js` está previsto para a E3 no §2 e foi fixado em versão exata (2.120.0).
- **Chave do Supabase:** só a chave publicável está no `environment.ts`, conforme o §5.3. Não há chave secreta.
- **Camadas:** o cliente fica num `InjectionToken` em `core/auth/`. A ordem de dependência respeita o §3: `core` não importa `features`.

## Sugestões (não bloqueiam)
- **Um só environment, sem separar desenvolvimento e produção.** Está em `apps/web/src/environments/environment.ts`. O `plan.md` (linha 5) prevê também um `environment.development.ts`, e o §5.3 da arquitetura define projetos Supabase separados para desenvolvimento e produção. Hoje não há `fileReplacements` no `angular.json`, então o build de produção na Vercel usaria o projeto `lwzpfulqjrtpllrdmvos`. Isso não quebra nada enquanto não existir um projeto de produção. Mesmo assim, vale registrar a decisão: adiar a separação ou criar já os dois arquivos.
- **Teste que repete constantes.** Em `apps/web/src/app/core/auth/supabase-client.spec.ts:12-16`, o primeiro teste repete literalmente a URL e a chave do environment. Ele quebra em qualquer troca de chave ou de projeto e não testa comportamento. O segundo teste já prova que o cliente usa os valores do environment, então o primeiro é dispensável.
- **Teste preso a um detalhe interno do supabase-js.** Em `supabase-client.spec.ts:44`, o teste espera a chave `'sb-lwzpfulqjrtpllrdmvos-auth-token'`. Esse nome é decidido pelo SDK e pelo ID do projeto, então pode mudar numa atualização do pacote ou numa troca de projeto. Para provar que o storage do "Lembrar de mim" está ligado ao cliente, basta `expect(getItem).toHaveBeenCalled()`.

## Observações fora do escopo deste diff
- **Lógica das duas gavetas em dois lugares.** `RememberMeStorage` repete a regra de gravar numa gaveta e apagar a outra, que já existe em `SessionStore.save`/`clear` (`apps/web/src/app/core/auth/session-store.ts:57-96`). Isso é aceitável se o `SessionStore` sair numa próxima tarefa da #22 (ele tem `// TODO #22`). Mas `RememberMeStorage` importa os tokens `PERSISTENT_SESSION_STORAGE` e `TAB_SESSION_STORAGE` desse arquivo. Se o `SessionStore` for apagado, os tokens precisam ir para outro arquivo antes, senão a compilação quebra. Se ele não for apagado, fica a duplicação e vale abrir uma Issue de manutenção.

Arquivos revisados:
- `/home/user/bora-la-utfpr/apps/web/package.json`
- `/home/user/bora-la-utfpr/apps/web/src/environments/environment.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/supabase-client.ts` (+ `.spec.ts`)
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/remember-me-storage.ts` (+ `.spec.ts`)
