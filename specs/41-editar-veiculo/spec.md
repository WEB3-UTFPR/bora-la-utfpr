---
issue: 41
status: aprovada   # rascunho | aprovada
---

# US04 (CA8) — Editar cor e capacidade de um veículo

## O problema

Hoje quem cadastrou um veículo com a cor ou a capacidade erradas precisa excluir e cadastrar de novo, e isso só é possível quando não há viagem futura ligada a ele. Editar resolve sem apagar nada. Para a disciplina, é também a parte "alterar" (PATCH) do CRUD no Supabase (ID22).

## A história

**Como** pessoa cadastrada, **eu quero** gerenciar meus veículos **para que** eu possa escolher com qual deles oferecerei caronas.

(US04 do `docs/prd.md`, critério novo CA8.)

## Critérios de aceite

- [ ] **CA1 — Dado** um veículo meu na lista, **quando** eu tocar em "Editar", mudar a cor ou a capacidade e salvar, **então** a mudança é gravada na tabela `vehicles` do Supabase (update, PATCH) e aparece na lista sem recarregar a página.
- [ ] **CA2 — Dado** que estou editando, **quando** a cor ficar vazia ou a capacidade não for um número inteiro positivo, **então** o formulário indica o que corrigir e o botão de salvar fica desligado, como no cadastro.
- [ ] **CA3 — Dado** que estou editando, **quando** eu olhar o formulário, **então** a placa aparece, mas não pode ser alterada.
- [ ] **CA4 — Dado** que a rede caiu ou o banco recusou a gravação, **quando** eu salvar, **então** aparece a mesma mensagem de falha de conexão do cadastro, e o veículo continua como estava na lista.

## Fora de escopo

- Trocar a placa.
- Ajustar viagens já publicadas: elas mantêm as vagas que tinham.
- Edição pelo json-server: os veículos já moram no Supabase (#36).

## Abandono no meio

- Fechar a aba ou cancelar a edição: nada é gravado; a lista continua igual.
- Rede cai ao salvar: CA4.
- Sessão expirou: o banco recusa (RLS da #36) e cai no CA4.

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| | |

## Depende de

- #36 — veículos no Supabase com RLS (já na `develop`). A política de UPDATE só da dona já existe.

## Dúvidas em aberto

| # | Dúvida | Quem responde |
| --- | --- | --- |
