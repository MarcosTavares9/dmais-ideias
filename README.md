# D+Ideias

Aplicação web para a Gestão da Qualidade cadastrar fichas de melhoria, consultar ideias e acompanhar sua avaliação. O PostgreSQL gera um número sequencial para cada ficha e um UUID para as URLs.

[Instalação por sistema](docs/INSTALACAO.md) · [API e Postman](docs/API.md) · [Banco e regras](docs/BANCO.md) · [Desenvolvimento](docs/DESENVOLVIMENTO.md)

## Executar em um comando

Com o Docker e o Compose v2 ativos, abra o terminal na pasta que contém `compose.yaml`. O comando funciona no PowerShell do Windows e no terminal do Linux ou macOS.

```sh
docker compose up -d --build --wait
```

Abra **[D+Ideias em localhost:5173](http://localhost:5173/)**. O Compose cria a aplicação e o PostgreSQL com 92 fichas fictícias em um volume persistente. Confira [a conexão com o banco](http://localhost:5173/health). Para parar sem perder os dados, use `docker compose stop`.

O [guia de instalação](docs/INSTALACAO.md) explica como preparar cada sistema, resolver conflito de porta e criar o banco sem Docker.

## Conferir o MVP

1. Em **Ideias**, consulte as fichas do ano mais recente ou selecione **Todos** no filtro de ano. Busque por RE e clique em **Ver** para abrir os seis campos de uma ficha.
2. Em **Nova ideia**, preencha RE, descrição da melhoria, processo atual, proposta, benefício e data da ficha. Confira o número criado. Outra ficha do mesmo autor na mesma data exige confirmação.
3. Como extensão do cadastro, **Iniciar análise** permite aprovar ou reprovar uma ideia. O histórico preserva decisões, exclusões lógicas e restaurações.
4. Em **Início → Por ano**, selecione 2025 para conferir 13 aprovações e 7 reprovações. O painel inicia no ano atual. Em 2026, a carga inclui 44 aprovadas, 18 reprovadas e 10 pendentes.

## Testar a API

[Importe a coleção do Postman](docs/Dmais-Ideias.postman_collection.json) e siga o [roteiro com exemplos de URL e JSON](docs/API.md). Cada chamada tem um exemplo independente. A coleção guarda o UID após o cadastro.

| Método | Rota | Função |
|---|---|---|
| ![GET](docs/get.svg) | `/health` | Conferir a API e o banco |
| ![GET](docs/get.svg) | `/ideas` | Filtrar, ordenar e paginar |
| ![GET](docs/get.svg) | `/ideas/summary` | Consultar indicadores e ranking |
| ![GET](docs/get.svg) | `/ideas/:uid` | Abrir a ficha e o histórico |
| ![POST](docs/post.svg) | `/ideas` | Cadastrar |
| ![PUT](docs/put.svg) | `/ideas/:uid` | Corrigir os seis campos |
| ![PATCH](docs/patch.svg) | `/ideas/:uid` | Alterar situação ou restaurar |
| ![DELETE](docs/delete.svg) | `/ideas/:uid` | Excluir logicamente com motivo |

## Modelo de dados

[![DER com a ficha e os eventos de situação](docs/der.png)](docs/der.svg)

[PDF](docs/der.pdf) · [SVG editável](docs/der.svg) · [SQL de criação](database/schema.sql) · [Dicionário e migrações](docs/BANCO.md)

## Código e escopo

A [interface React](frontend/src) utiliza TypeScript, Vite, Sass e Tailwind CSS. A [API Express](backend/src) utiliza TypeScript, Zod e PostgreSQL 18. O [guia técnico](docs/DESENVOLVIMENTO.md) descreve as camadas, os testes e a integração.

O MVP é uma demonstração local sem autenticação. Use dados fictícios. Quem tem acesso à API pode alterar fichas. O UID identifica o recurso e não substitui uma verificação de permissão.
