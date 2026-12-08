# Parecer de Conformidade — Tarefa 2

**Veredito:** APONTAMENTOS

(Uso "APONTAMENTOS" porque é o termo exato que `.agents/agents/revisor-conformidade.md` define. Corresponde ao "COM APONTAMENTOS" do despacho.)

Fontes: `specs/11-entrar-sair-conta/spec.md`, `plan.md` (Tarefa 2) e `git diff --cached` (base 3d49ff4, 5 arquivos em `apps/web/src/app/core/auth/`). Testes: `npm run test:ci` → 29 arquivos, **365 testes passando**.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 (serviço): e-mail e senha corretos de conta confirmada e sem bloqueio → acessa a conta com as permissões correspondentes | atendido (menu e perfil nas telas ficam para as Tarefas 5 e 7) | `auth.ts:218-250`; teste `auth.spec.ts` "should sign in with the right e-mail and password…" |
| CA5 (serviço): e-mail não cadastrado e senha errada dão a mesma mensagem "E-mail ou senha incorretos. Confira e tente de novo." | atendido (a conta sem resumo da US01 antiga também cai aqui, como diz "Fora de escopo") | `auth.ts:40-45, 66-75, 224-229`; teste "should give the same INVALID_CREDENTIALS…" compara os três erros com `toEqual` e confere que o perfil não é buscado |
| CA7 (serviço): falha no serviço de acesso informada, com nova tentativa possível | atendido: rede (status 0), 500 e tempo esgotado de 15 s viram `SIGN_IN_FAILED` com o texto da spec; defeito interno passa sem disfarce; os sinais só são preenchidos quando dá certo | `auth.ts:47-62, 244-248`; testes de rede/500, de timeout com relógio falso e de defeito interno |
| CA6 (permissões): pendente ou bloqueada fica só com consulta de viagens | atendido no serviço (aviso e desvio ficam para as Tarefas 5 e 6) | `auth.ts:151-178, 199-215`; testes "pending account", "blocked account", "both pending and blocked", "block expired/absent/null" |
| RN18 / decisão "Conta bloqueada": bloqueada enquanto `blockedUntil` não passou; o texto traz a data em DD/MM/AAAA HH:mm | atendido (vale `>` estrito: no instante exato do fim, a conta já está liberada, e há teste disso) | `auth.ts:78-88, 199-207` |
| Abandono no meio: queda de conexão ou resposta que não chega → falha, sem gravar nada | atendido no serviço: entrar só faz GET e não grava nada; o timeout cobre a cadeia inteira | `auth.ts:244` |
| CA10 (parte da entrada): o resultado e os sinais não contêm a senha | atendido | teste CA1 com `not.toContain(password)` |
| Glossário (`docs/architecture.md` §5.1) | sem divergência: `blockedUntil` na conta de autenticação é decisão explícita da spec; `User` não muda | `auth.model.ts` |

## Apontamentos
1. **`isSignedIn` fica verdadeiro sem senha conferida quando o cadastro da US01 cai no ramo "existing-pending"** — `apps/web/src/app/core/auth/auth.ts:212` (com `auth.ts:346-349` e `mock-auth-data.ts:161-167`)
   Critério violado: CA1, "**Dado** um e-mail e uma senha corretos […] **então** acessarei a conta", e a decisão "Mensagens e menu": "conectado, mostra o primeiro nome da pessoa e 'Sair'".
   Evidência: o novo `isSignedIn` é só `!!currentAccount() && !!currentUser()`. Em `signUp`, quando o e-mail digitado já pertence a uma conta **pendente**, o serviço preenche `currentUser` e `currentAccount` com a conta existente (`auth.ts:348-349`) e devolve o erro `EMAIL_ALREADY_EXISTS_PENDING`. Nem `registerOrReconcileAccount` nem `reconcileUserForAccount` comparam a senha com o resumo guardado. Resultado: quem digitar no cadastro o e-mail pendente de outra pessoa, com qualquer senha, passa a contar como "conectado" com o perfil dela. Pelas Tarefas 5 e 7 já planejadas, o menu mostraria o nome dessa pessoa com "Sair", e as telas usariam o perfil dela. Nenhum teste cobre esse caso para `isSignedIn`: os testes em `auth.spec.ts:934/956` tratam do cadastro novo. Há um efeito parecido em `confirmEmail` e `resendConfirmation` (`auth.ts:262, 301, 304`): eles trocam `currentAccount` pela conta do token sem trocar `currentUser`. Com alguém já conectado, `isSignedIn` e `canDrive` passam a misturar a conta de B com o perfil de A.
   Sobre a decisão do implementador: considerar a pessoa conectada logo após **criar** a conta com a própria senha (ramo "created") não contradiz a spec. A spec não pede isso, mas também não proíbe. O problema está só nos caminhos que preenchem os sinais sem conferir a credencial. Quem decide a correção é o usuário. Também cabe avisar para abrir uma Issue, caso ele entenda que o ajuste pertence ao fluxo da US01.

## Avaliação das decisões do implementador (sem apontamento, exceto a já citada)
- **Perfil ausente vira `SIGN_IN_FAILED`**: compatível com a spec. Conta sem perfil é dado inconsistente no serviço, não credencial errada. Usar `INVALID_CREDENTIALS` mentiria para quem acertou a senha. A spec não define esse caso, e a mensagem de "Falha no serviço de acesso" é a mais próxima. Há teste.
- **Motivo de pendente mantém o texto da US01**: compatível. O aviso "Confirme seu e-mail para solicitar ou oferecer caronas. Enquanto isso, você pode consultar viagens." é da tela, e o plano o põe na `TripsPage` (Tarefas 5 e 6). Fica uma assimetria: o motivo de bloqueio já usa o texto inteiro do aviso, e o de pendente não. Quando a Tarefa 6 fizer o aviso, confira que ele vem da tabela "Mensagens exibidas", e não de `permissions().*.reason`.
- **Pendente e bloqueada mostra o motivo de suspensão**: a spec não define esse caso. Escolher a restrição mais forte é razoável e há teste (`auth.spec.ts:1113`). Efeito para o usuário avaliar: nesse caso o aviso de pendente, com o botão "Reenviar link de confirmação", não aparece.
- **`isSignedIn` verdadeiro logo após o cadastro da US01**: aceitável para o ramo "created". Os ramos sem conferência de senha estão no apontamento 1.
- **Permissões só recalculam o bloqueio quando a conta muda** (`auth.ts:197-207`; o relógio não é sinal): um bloqueio que vence com a página aberta continua valendo até a conta mudar. Recarregar a página (o `restoreSession` da Tarefa 3) ou entrar de novo resolve. A spec ("Enquanto essa data não passou, a conta está bloqueada") fica atendida em cada leitura da conta. O que sobra é atraso dentro da mesma página, nunca liberação antecipada, e a limitação está comentada no código. Não reprovo.

Arquivos relevantes:
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.model.ts
- /home/user/bora-la-utfpr/specs/11-entrar-sair-conta/spec.md
