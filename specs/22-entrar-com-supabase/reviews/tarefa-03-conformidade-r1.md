# Parecer de Conformidade — Tarefa 3

**Veredito:** APROVADO

Testes rodados: `auth.spec.ts` e `sign-up.spec.ts` passaram (2 arquivos, 94 testes). Nenhum arquivo foi alterado.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA6: a conta nasce no Supabase com o nome nos metadados, o perfil nasce no json-server com `authUserId` igual ao id do Supabase, e a pessoa já fica conectada | atendido | `apps/web/src/app/core/auth/auth.ts` (signUp, `options.data {firstName,lastName}` → `loadProfile` → `startSupabaseSession`). Testes: `auth.spec.ts` "should create the account in Supabase…(CA6)" e o teste integrado em `sign-up.spec.ts`, que usa o AuthService de verdade com HttpTestingController e confere o POST `/users` com `authUserId: 'sb-lucas'`, o token e a ida para `/trips` |
| CA7: "Este e-mail já está cadastrado." aparece no campo do e-mail, com o caminho para entrar | atendido | `auth.ts` `fromSupabaseSignUpError` (`user_already_exists`), `sign-up.html` (`emailServerError` com link para `/auth/sign-in`). Testes: CA7 em `auth.spec.ts` (sem perfil criado e ninguém conectado) e em `sign-up.spec.ts` (texto e `href` do link) |
| CA3 (cadastro): falha ou erro do Supabase gera mensagem em português, o botão volta a funcionar e dá para tentar de novo | atendido | `auth.ts` `createSignUpFailedError`, `timeout(SIGN_UP_TIMEOUT_MS)`, `catchError`. Testes: erro de rede, erro 500, resposta sem sessão, falha ao gravar o perfil, tempo esgotado em 15s seguido de nova tentativa que dá certo, e na tela `isLoading` falso com os campos mantidos |
| Abandono: a conta nasce mas o perfil não é gravado; o nome segue nos metadados | atendido | O nome vai em `options.data`. A falha ao gravar o perfil deixa a pessoa desconectada e o perfil fica para a próxima entrada pelo `loadProfile` (CA10, já da Tarefa 2) |
| Abandono: o Supabase não responde e a tela nunca fica carregando para sempre | atendido | Teste com timers falsos: nada em 14.999 ms, falha em 15.000 ms |
| CA4 (consistência): o cadastro não tem "Lembrar de mim" | atendido | `setRememberMe(false)` antes do `signUp`, e o teste confere a ordem das chamadas |

## Avaliação dos testes removidos (US01, cadastro simulado)
A remoção está coberta pela spec. Nenhum dos testes removidos prova um comportamento que a #22 mantém:
- **US01 CA1 (conta pendente) e o teste CA2/CA11 de envio simulado, com a falha do primeiro envio:** a spec diz que a confirmação está desligada e "toda conta nova já nasce confirmada". Confirmação e reenvio estão em "Fora de escopo" e a premissa os marca com `// TODO #22`, que aparece em `auth.ts`, `sign-up.ts` e `sign-up.html`.
- **US01 CA12 (resultado desconhecido e retomada sem duplicar):** a seção "Abandono no meio" troca isso por "passou disso, mensagem de falha e nova tentativa (CA3)". A duplicação agora é impedida pelo próprio Supabase (CA7).
- **US01 CA10 (resumo da senha em `mockAuthAccounts`):** perdeu o sentido, porque a senha passa a ir só para o Supabase. Os testes novos confirmam que nada é gravado em `mockAuthAccounts` e que a senha não aparece no perfil nem na conta.
- **US01 CA13 (falha de rede):** foi substituído pelos testes de CA3.
- **US01 CA7 "pendente" (EMAIL_ALREADY_EXISTS_PENDING):** não existe mais conta pendente, então só sobra o caso confirmado, que é o CA7 da #22.

## Apontamentos

Nenhum.

Duas observações, que não são apontamentos:
- Depois do cadastro a pessoa vai para `/trips`. A spec não fixa esse destino no CA6, mas é o mesmo padrão do CA1 e é o que permite ver que ela "já fica conectada". Não considero escopo inflado.
- A caixa de demonstração da confirmação simulada continua em `sign-up.html`, mas o cadastro não manda mais nada para ela. Isso é coerente com "fica simulado / TODO #22". Fica o registro para a segunda parte da #22.
