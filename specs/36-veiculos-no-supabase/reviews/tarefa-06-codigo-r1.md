# Parecer de Código: Tarefa 6

**Veredito:** APROVADO

Os 14 testes dos dois arquivos de teste passam e `npm run lint` não acusa nada ("All files pass linting").

## Apontamentos (bloqueiam)
Nenhum.

O diff segue o `docs/architecture.md`:
- **Padrões do Angular (linha 52):** estado em signal exposto só para leitura com `asReadonly()`, `inject()`, `@if` e componente standalone.
- **Camadas (linhas 212-221):** `shared/layout` importa um Service de `core/`, o que é permitido. Não há acesso ao servidor.
- **Modo zoneless (linha 51):** a renderização é notificada porque o signal é lido direto no template.
- **Sem vazamento de ouvintes:** os ouvintes de `online`/`offline` são removidos via `DestroyRef`, e há teste que cobre isso.
- **Acesso ao navegador:** a `window` é obtida por `inject(DOCUMENT).defaultView`, com proteção para quando ela não existe, sem acesso direto a variáveis globais.
- **CSS:** os tokens usados (`--space-sm`, `--layout-margin`, `--text-compact`, `--color-text`, `--color-surface`) existem em `apps/web/src/styles.css`. CSS por componente com `styleUrl` já é usado em outros componentes do repositório.
- **Sem duplicação:** procurei por `onLine`, `offline` e "sem conexão" e não há outra lógica de conectividade no repositório.
- **Testes:** eles verificam o comportamento (eventos da `window` e o texto exibido) e não detalhes internos. Os testes do `AppShell` disparam `online` antes de começar, o que os protege do estado deixado por outros arquivos com `isolate: false` (linha 458).

## Sugestões (não bloqueiam)
- `apps/web/src/app/shared/layout/app-shell/app-shell.html:3-5`: o elemento com `role="status"` é criado dentro do `@if` já com o texto. Alguns leitores de tela só anunciam mudanças em uma região `status` que já estava na página. Para o aviso ser anunciado com segurança, a sugestão é deixar o container `role="status"` sempre presente e colocar o `@if` só em volta do texto.
- `apps/web/src/app/core/connectivity/connectivity.service.spec.ts:37-45`: o teste "stop listening" usa `TestBed.resetTestingModule()` para simular a destruição do injector. É aceitável, mas o nome poderia dizer que o objetivo é evitar vazamento de ouvintes entre telas e testes.

## Observações fora do escopo deste diff
- Nenhuma.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/core/connectivity/connectivity.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/connectivity/connectivity.service.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/app-shell/app-shell.ts
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/app-shell/app-shell.html
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/app-shell/app-shell.css
- /home/user/bora-la-utfpr/apps/web/src/app/shared/layout/app-shell/app-shell.spec.ts
