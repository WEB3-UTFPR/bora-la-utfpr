Veredito: **COM APONTAMENTOS.** Há 1 apontamento bloqueante, e é pequeno. O resto do diff segue a arquitetura.

Escopo: diff contra `01b8c9a` (rota, `forgot-password.ts/.html/.spec.ts`, `styles.css`). Testes: 34 arquivos e 521 testes passando. `npx ng lint`: "All files pass linting".

## Apontamentos (bloqueiam)

1. **A extração do token do link foi copiada de uma função que já existe.** Está em `/home/user/bora-la-utfpr/apps/web/src/app/features/auth/forgot-password/forgot-password.ts:32-39` (`function extractToken(link: string)`). A mesma lógica já existe em `/home/user/bora-la-utfpr/apps/web/src/app/features/auth/components/demo-mailbox/demo-mailbox.ts:60-67` (`DemoMailbox.extractToken`). As duas fazem `indexOf('?')`, depois `URLSearchParams(...).get('token') ?? ''`.
   - Regra violada: a regra do revisor contra "duplicação de regra que já existe em outro lugar do repo". Também o §2.1/§6 do `architecture.md`: o formato dos links simulados (`MockAuthMessage.link`) é contrato da camada de autenticação e marcado `// TODO #22`, que troca pelo Supabase Auth.
   - Prejuízo concreto: o formato `/auth/<rota>?token=` passa a ser interpretado em dois lugares. Na migração da #22, ou em qualquer mudança no formato do link (outro nome de parâmetro, link absoluto), quem corrigir um lugar quebra o outro em silêncio. Nesse caso o link "Criar nova senha" ou "Confirmar e-mail" passa a levar `token=''`, e nenhum teste de tela acusa, porque cada spec simula o próprio link.
   - Direção, sem impor a solução: ter uma única função (por exemplo, em `core/auth/`, junto do modelo) usada pelas duas telas.

## Sugestões (não bloqueiam)

- `emailError` e `isSubmitDisabled`, com o truque `formEvents` (`toSignal(form.events.pipe(startWith(null)))`), repetem quase linha a linha o que está em `sign-in.ts:84-106`. Ainda não é regra de negócio, e o padrão é consistente com a US02. Mas, se uma terceira tela (a `reset-password` da Tarefa 4) repetir isso, vale um helper.
- `EMAIL_REQUIRED_MESSAGE` e `EMAIL_FORMAT_MESSAGE` são importados de `sign-in/sign-in.ts`, e `trimmedEmailValidator` de `sign-up/sign-up.ts`. Ficam dentro da mesma feature, então não violam o §3. Mas acoplam uma tela ao arquivo de componente de outra. Um `auth-form-validation.ts` na pasta `features/auth/` deixaria isso explícito. O padrão já existia (sign-in importa de sign-up).
- O checkbox "Simular falha no envio" é um `<input type="checkbox">` nativo, e não um componente PrimeNG, como pede a regra 2 de `01-angular-strict-rules.md`. É o mesmo padrão do `DemoMailbox` já existente, por isso fica como sugestão.
- `aria-describedby="forgot-password-email-error"` fica no campo mesmo quando o `<small>` não existe, apontando para um id ausente. Mesmo padrão do `sign-in.html:20`.
- A marcação da caixa de demonstração (aviso, toggle, estado vazio) repete a do `DemoMailbox`. Isso está previsto no plano ("a caixa de demonstração fica na própria tela"), então não é apontamento, só um registro.

## Pontos conferidos sem problema

- Arquitetura e regras Angular:
  - Componente standalone sem `standalone: true`, `inject()`, estado em `signal`/`computed`, `@if`.
  - Reactive Forms tipado com `nonNullable` e envio desabilitado com erro ou durante o envio (§2.1).
  - Acesso só pelo `AuthService`, sem `HttpClient` na tela.
  - `takeUntilDestroyed`.
- Erros: a falha prevista (`RESET_REQUEST_FAILED`) vira mensagem do Service. O defeito interno vai ao `ErrorHandler` com mensagem genérica, sem engolir a falha (padrão da US02, plano linha 5).
- Rota `forgot-password` em `AUTH_ROUTES`, conforme o mapa do §4.
- CSS no `styles.css` global, com tokens. O `max-width: 480px` tem precedente em `styles.css:594`.
- Testes: guiados por DOM, ids e `data-testid` estáveis, e AuthService simulado no contrato público. Não estão acoplados à implementação.

## Observações fora do escopo deste diff

- `features/auth/sign-up/sign-up.css` e `components/*/*.css` (demo-mailbox, account-permissions) são CSS por componente, o que contraria a regra 2 de `01-angular-strict-rules.md` (só `styles.css`). Candidato a Issue de manutenção.
- O §6 de `docs/architecture.md` ainda não tem a linha da US03 (`/auth/forgot-password`). Presumo que seja tarefa posterior do plano. Se não for, conferir no fechamento da Issue.

Revisei só o diff, sem alterar nenhum arquivo.
