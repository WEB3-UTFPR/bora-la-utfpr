---
issue: 15
status: aprovada
---

# US03 — Redefinir a senha

## O problema

Quem esquece a senha hoje perde a conta: a tela de entrada da US02 não oferece
nenhum caminho de volta, e criar outra conta com o mesmo e-mail é impedido pela
US01. Sem recuperar o acesso, a pessoa deixa de ver suas caronas e viagens.

## A história

**Como** pessoa cadastrada que esqueceu a senha, **eu quero** receber um link no
meu e-mail **para que** eu possa definir uma nova senha e recuperar o acesso.

Fonte funcional: US03 e RN03 de `docs/prd.md`. Esta entrega é o MVP/E2: a conta,
o link e o envio de e-mail são simulados no json-server, conforme
`docs/architecture.md`, e a demonstração usa só dados fictícios. As rotas são as
planejadas no mapa de rotas: `/auth/forgot-password` e `/auth/reset-password`.

### Decisões do entendimento (Gabriel, 2026-12-06)

| Tema                    | Decisão                                                                                                                                                                                                                                      |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Começo**              | A tela de entrada (`/auth/sign-in`) ganha o link "Esqueci minha senha?", embaixo do campo de senha, que leva a `/auth/forgot-password`.                                                                                                      |
| **E-mail simulado**     | Como na US01, nenhum e-mail real é enviado. A tela de pedido mostra uma caixa de entrada de demonstração, com o aviso "nenhum e-mail real foi enviado", o link para `/auth/reset-password?token=<token>` e a opção "Simular falha no envio". |
| **Não revelar a conta** | Com ou sem conta, a tela de pedido mostra a mesma frase. A caixa de demonstração só recebe a mensagem quando a conta existe, como num e-mail de verdade, em que só o dono da caixa vê o que chegou.                                          |
| **Validade do link**    | O link vale **1 hora** a partir da emissão e só pode ser usado uma vez. Um novo pedido para a mesma conta invalida o link anterior: só o último funciona.                                                                                    |
| **Nova senha**          | Mesmas regras do cadastro: no mínimo 8 caracteres e confirmação idêntica. Repetir a senha antiga não é proibido. A senha é guardada como resumo (hash SHA-256 com novo sal), como na US02, nunca em texto claro.                             |
| **Depois de trocar**    | A tela mostra o sucesso e um link para a tela de entrada. A pessoa **não** entra sozinha na conta.                                                                                                                                           |
| **Pendente/bloqueada**  | Contas com e-mail pendente ou bloqueadas também podem trocar a senha. Trocar a senha não confirma o e-mail nem tira o bloqueio.                                                                                                              |
| **Resposta perdida**    | Se a resposta da troca não chegar, a tela não afirma sucesso nem falha e orienta a tentar entrar com a nova senha ou pedir outro link.                                                                                                       |

### Tela de pedido (`/auth/forgot-password`)

Título "Esqueci minha senha", campo "E-mail" e botão "Enviar link". Um link volta
para "Entrar". Ao lado (ou abaixo, no celular), a caixa de entrada de
demonstração. Enquanto o pedido está em andamento, o botão fica desabilitado.

### Tela de nova senha (`/auth/reset-password?token=<token>`)

Título "Criar nova senha", campos "Nova senha" e "Confirmar nova senha" e botão
"Salvar nova senha". Com link inválido, expirado ou já usado, o formulário não
aparece: aparece a orientação e um link para `/auth/forgot-password`.

### Mensagens exibidas

| Situação                            | Mensagem                                                                                                                 |
| :---------------------------------- | :----------------------------------------------------------------------------------------------------------------------- |
| E-mail vazio                        | `"Informe seu e-mail."`                                                                                                  |
| E-mail com formato inválido         | `"Informe um e-mail válido."`                                                                                            |
| Pedido concluído (com ou sem conta) | `"Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha."`                                    |
| Falha no envio do link              | `"Não foi possível enviar o link agora. Verifique sua conexão e toque em \"Enviar link\" de novo."`                      |
| Nova senha vazia                    | `"Informe a nova senha."`                                                                                                |
| Nova senha curta                    | `"A senha deve ter no mínimo 8 caracteres."`                                                                             |
| Confirmação vazia                   | `"Confirme a nova senha."`                                                                                               |
| Confirmação diferente               | `"As senhas não conferem."`                                                                                              |
| Senha alterada                      | `"Senha alterada. Entre com a nova senha."`                                                                              |
| Link inválido, expirado ou usado    | `"Este link não vale mais. Peça um novo link para criar sua senha."`                                                     |
| Falha ao salvar a nova senha        | `"Não foi possível salvar a nova senha. Sua senha anterior continua valendo. Toque em \"Salvar nova senha\" de novo."`   |
| Resposta da troca não chegou        | `"Não conseguimos confirmar se a senha foi alterada. Tente entrar com a nova senha. Se não funcionar, peça outro link."` |
| Se o servidor der erro ou cair      | `"Não foi possível conferir o link agora…"`                                                                              |

## Critérios de aceite

- [ ] **CA1 — Dado** que possuo uma conta, **quando** eu informar meu e-mail em `/auth/forgot-password` e pedir o link, **então** o sistema enviará (de forma simulada) um link para `/auth/reset-password`, válido por 1 hora, que aparece na caixa de entrada de demonstração com o aviso de que nenhum e-mail real foi enviado; um novo pedido invalida o link anterior.
- [ ] **CA2 — Dado** um link válido, **quando** eu informar e confirmar uma nova senha, **então** o sistema atualizará minha senha, marcará o link como usado e mostrará "Senha alterada. Entre com a nova senha." com um link para a tela de entrada, sem me conectar automaticamente.
- [ ] **CA3 — Dado** que redefini a senha, **quando** eu entrar novamente em `/auth/sign-in`, **então** a nova senha permitirá o acesso e a anterior será recusada com "E-mail ou senha incorretos."; se meu e-mail estava pendente ou minha conta bloqueada, continuará assim.
- [ ] **CA4 — Dado** um link inválido, expirado (1 hora ou mais desde a emissão), substituído por um pedido novo ou já utilizado, **quando** eu tentar redefinir a senha, **então** o sistema impedirá a alteração, não mostrará o formulário e orientará a pedir outro link, com um link para `/auth/forgot-password`.
- [ ] **CA5 — Dado** um e-mail sem conta, **quando** eu pedir a recuperação, **então** nenhuma conta será criada, nenhuma mensagem chegará à caixa de demonstração e a tela mostrará a mesma frase de quem tem conta.
- [ ] **CA6 — Dado** que ocorreu uma falha no envio (inclusive a simulada) ou ao salvar a nova senha, **quando** a operação falhar, **então** o sistema informará o problema, manterá os campos preenchidos, preservará a senha anterior e permitirá tentar novamente; enquanto a operação estiver em andamento, o botão fica desabilitado.
- [ ] **CA7 — Dado** que estou na tela de entrada, **quando** eu tocar em "Esqueci minha senha?", **então** irei para `/auth/forgot-password`.
- [ ] **CA8 — Dado** que faltam dados, o e-mail tem formato inválido, a nova senha tem menos de 8 caracteres ou a confirmação é diferente, **quando** eu preencher ou tentar enviar, **então** cada campo mostra sua mensagem e o botão fica desabilitado.
- [ ] **CA9 — Dado** que enviei a nova senha, **quando** a resposta não chegar (conexão caiu ou tempo esgotado), **então** a tela sai do carregamento e mostra "Não conseguimos confirmar se a senha foi alterada…", sem afirmar sucesso nem falha.

> CA7, CA8 e CA9 não estão no PRD como texto: detalham a porta de entrada do
> fluxo, a validação dos formulários e o abandono no meio da troca.

## Fora de escopo

- Supabase Auth real, e-mail real (SMTP) e RLS (E3, `// TODO #22`).
- Limitar o número de pedidos por minuto, CAPTCHA ou entrar com Google.
- Encerrar sessões abertas em outros aparelhos depois da troca.
- Conectar a pessoa automaticamente depois da troca.
- Proibir repetir a senha antiga ou exigir composição (letras, números, símbolos).
- Confirmar o e-mail ou tirar o bloqueio pela troca de senha.

## Abandono no meio

Se a pessoa sair da tela de pedido antes de enviar, nada acontece. Se sair depois
de pedir, o link continua valendo até completar 1 hora ou até um pedido novo
(CA1, CA4). Se a falha simulada estiver ligada ou a conexão cair durante o
pedido, a tela informa, mantém o e-mail e permite tentar de novo (CA6).

Se a pessoa abrir o link e sair da tela de nova senha sem salvar, a senha antiga
continua valendo e o link continua utilizável até expirar. Se o salvamento
falhar com resposta de erro, nada mudou: a senha anterior vale e ela pode tentar
de novo (CA6). Se a resposta nunca chegar, a troca pode ter acontecido ou não; a
tela não afirma nenhum dos dois e orienta testar a nova senha ou pedir outro link
(CA9). A troca da senha e a marcação do link como usado são gravadas juntas, para
que um link nunca fique usado sem a senha ter mudado.

## Assume que

| Premissa                                                                                                                                                                                                            | Issue que fecha                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Conta, link de recuperação, resumo da senha e envio de e-mail são simulados no json-server e no navegador; na E3, o Supabase Auth envia o e-mail real e troca a senha. O código do substituto recebe `// TODO #22`. | [#22 — Migração para Supabase Auth na E3](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/22) |
| Procurar a conta pelo token traz as contas ao navegador, porque o json-server não filtra listas dentro da conta; o mesmo limite da confirmação da US01.                                                             | [#22](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/22)                                     |

## Depende de

- #3 (US01, criar e confirmar conta) e #11 (US02, entrar e sair), já na `develop`.

## Dúvidas em aberto

| #   | Dúvida | Quem responde |
| --- | ------ | ------------- |
