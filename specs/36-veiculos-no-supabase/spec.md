---
issue: 36
status: rascunho   # rascunho | aprovada
---

# US04 (E3) — Veículos no Supabase, protegidos por RLS

## O problema

Hoje os veículos moram no json-server. Ele não sabe quem está chamando: qualquer pessoa
que conheça o endereço da API consegue editar ou excluir o veículo de outra. Com o login
já no Supabase (#22), dá para levar os veículos para uma tabela de verdade, onde o próprio
banco recusa a escrita de quem não é dono. Junto, a navegação ganha três acabamentos que
faltam para a defesa: o detalhe da viagem chega pré-carregado, endereço inexistente tem
uma página própria e o app avisa quando está sem internet.

## A história

**Como** pessoa cadastrada, **eu quero** gerenciar meus veículos **para que** eu
possa escolher com qual deles oferecerei caronas.

(Mesma US04 do `docs/prd.md`, já `Live`. Esta spec troca onde os dados moram e
mantém o comportamento das telas.)

## Critérios de aceite

- [ ] **CA1 — Dado** que estou conectado, **quando** eu cadastrar, listar ou excluir veículos, **então** os dados são lidos e gravados na tabela `vehicles` do Supabase, e as telas de veículos e de nova viagem funcionam como antes (limite de três, placa repetida, viagem futura bloqueando a exclusão).
- [ ] **CA2 — Dado** que a conta B está conectada, **quando** ela tentar alterar ou excluir um veículo da conta A direto pela API do Supabase, **então** o banco não altera nada (RLS), e isso fica provado por um script de verificação salvo no repositório.
- [ ] **CA3 — Dado** que não estou conectado, **quando** eu chamar a tabela `vehicles` pela API, **então** não recebo nenhum veículo.
- [ ] **CA4 — Dado** que sou passageiro confirmado de uma viagem, **quando** eu abrir o detalhe dela, **então** continuo vendo a placa e a cor do veículo, agora lidas do Supabase.
- [ ] **CA5 — Dado** que a rede caiu, **quando** eu cadastrar, listar ou excluir um veículo, **então** a tela mostra a mesma mensagem de falha de conexão de hoje, sem ficar carregando para sempre.
- [ ] **CA6 — Dado** um endereço de viagem válido, **quando** eu abrir `/trips/:tripId`, **então** um resolver busca a viagem antes de a tela aparecer.
- [ ] **CA7 — Dado** um endereço que não existe no app, ou uma viagem que não existe, **quando** eu abrir esse endereço, **então** vejo uma página "Página não encontrada" com um link para voltar ao início.
- [ ] **CA8 — Dado** que o aparelho perdeu a internet, **quando** eu estiver usando o app, **então** aparece um aviso "Você está sem conexão" que some sozinho quando a internet volta.

## Fora de escopo

- Migrar viagens, caronas e perfis para o Supabase (continuam no json-server).
- Copiar os veículos que já existem no json-server: quem já tinha veículo cadastra de novo.
- Editar um veículo pela tela (a US04 só cadastra e exclui).
- Funcionamento completo offline (cache de dados); o CA8 é só o aviso.

## Abandono no meio

- Fechar a aba no meio do cadastro: nada é gravado até o Supabase responder; ao voltar, a lista mostra o que de fato existe.
- Rede cai no meio do envio: cai no CA5, com a mensagem de falha de conexão.
- Sessão do Supabase expira: a chamada vai sem dono e o banco recusa (CA3); o `signedInGuard` já manda a pessoa entrar de novo.
- Resposta que nunca chega: as mesmas regras de erro de rede de hoje valem (CA5).

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| Viagens continuam no json-server; a checagem de "viagem futura" antes de excluir ainda consulta `/trips` lá. | — (fora desta entrega; sem migração planejada antes da defesa) |

## Depende de

- #22 — Entrar com Supabase (já na `develop`).

## Decisões tomadas no brainstorming

1. **Quem lê:** qualquer pessoa conectada pode ler veículos (o passageiro confirmado precisa ver placa e cor, CA4). Visitante sem login não lê nada (CA3).
2. **Quem escreve:** só a dona. A tabela ganha a coluna `owner_id`, preenchida pelo próprio banco com `auth.uid()`, e as políticas de INSERT, UPDATE e DELETE exigem `owner_id = auth.uid()`.
3. **Compatibilidade:** a coluna `user_id` guarda o id do perfil no json-server, para as viagens continuarem apontando para o mesmo dono. As telas não mudam.
4. **Resolver e 404 juntos:** se o resolver não achar a viagem, manda para a página 404 (CA7).

## Dúvidas em aberto

| # | Dúvida | Quem responde |
| --- | --- | --- |
