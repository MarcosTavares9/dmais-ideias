# Arquitetura e validação

[Início](../README.md) · [Instalação](INSTALACAO.md) · [Postman](API.md) · [Banco](BANCO.md)

## Fluxo da aplicação

A arquitetura separa a interface React da API REST. Na organização MVC, o React monta a View, os controllers recebem HTTP e a camada de Model reúne tipos, regras e persistência.

| Caminho | Responsabilidade |
|---|---|
| [backend/src/routes](../backend/src/routes) e [controllers](../backend/src/controllers) | Rotas, leitura do corpo e respostas HTTP |
| [validators](../backend/src/validators) e [middlewares](../backend/src/middlewares) | Tipos de entrada, campos permitidos, limites e erros |
| [models](../backend/src/models) e [services](../backend/src/services) | Contratos, transformações e decisões permitidas por situação |
| [repositories](../backend/src/repositories) | SQL parametrizado, agregações e verificação de duplicidade protegida por transação |
| [frontend/src/pages](../frontend/src/pages) | Painel, listagem e ficha |
| [components](../frontend/src/components) | Formulário compartilhado de cadastro e edição, diálogos, tabelas, paginação, histórico, filtros e gráficos |
| [lib](../frontend/src/lib) e [services](../frontend/src/services) | Calendário, formatação e cliente HTTP tipado |

Os dois pacotes usam TypeScript estrito. As páginas e componentes usam TSX e arquivos Sass com sintaxe SCSS. [index.css](../frontend/src/index.css) define a base e o tema do Tailwind. O gráfico e o ranking calculam a altura e a largura das barras de acordo com os dados.

A [configuração de calendário](../backend/src/config/calendar.ts) define o fuso de São Paulo para API, PostgreSQL e build da interface. Ao alterar o fuso, recompile ambos os pacotes. O [Vite](../frontend/vite.config.ts) serve a navegação HTML e encaminha pedidos JSON à API. No Compose, o Express entrega os arquivos estáticos compilados e as rotas JSON na mesma origem.

## Testes locais

Na raiz, instale as ferramentas de qualidade e as dependências das duas aplicações. Cada diretório tem um lockfile.

```sh
npm ci
npm --prefix backend ci
npm --prefix frontend ci
npm run lint
npm run format:check
npm --prefix backend run typecheck
npm --prefix frontend run typecheck
npm --prefix backend test
npm --prefix frontend test
npm --prefix backend run build
npm --prefix frontend run build
```

`npm run format` reescreve os fontes com Prettier. Use `npm run format:check` para apenas conferir o padrão. Os testes unitários verificam validadores, datas, ordenação e paginação.

## Integração com PostgreSQL descartável

O [teste de integração](../backend/integration/ideas.ts) sobe uma API temporária em porta livre e exige um banco vazio chamado `ideias_test`. Ele ignora a conexão normal da aplicação, recusa hosts externos e não apaga tabelas. Crie uma instância nova para cada execução.

Na raiz, inicie o banco de teste e aguarde até o segundo comando indicar que o PostgreSQL aceita conexões. A porta 55432 fica restrita à máquina local.

```sh
docker run --rm -d --name dmais-teste -e POSTGRES_PASSWORD=teste_local -e POSTGRES_DB=ideias_test -p 127.0.0.1:55432:5432 postgres:18-alpine
docker exec dmais-teste pg_isready -h 127.0.0.1 -U postgres -d ideias_test
```

Linux e macOS

```sh
TEST_DATABASE_URL=postgresql://postgres:teste_local@127.0.0.1:55432/ideias_test npm --prefix backend run test:integration
```

Windows, PowerShell

```powershell
$env:TEST_DATABASE_URL = "postgresql://postgres:teste_local@127.0.0.1:55432/ideias_test"
npm --prefix backend run test:integration
```

Ao terminar, `docker stop dmais-teste` encerra e descarta somente o contêiner temporário criado com `--rm`. A suíte tem 8 testes e cobre:

| Teste | O que garante |
|---|---|
| Cadastros simultâneos do mesmo RE | Com zeros diferentes (542, 0542...), só um é gravado. Os demais recebem 409. A confirmação também vale uma única vez |
| Decisões concorrentes | Aprovar e reprovar ao mesmo tempo gera uma única transição e o histórico continua coerente |
| Matriz de transições | Cada passagem permitida funciona e cada proibida recebe 409. Reprovar exige motivo (400). O histórico guarda todos os eventos |
| Ficha repetida | O 409 informa a ficha existente. A confirmação serve só para a ficha mais recente. A regra vale também na edição |
| Exclusão e restauração | Excluir exige motivo, a ficha some da lista e o número não é reaproveitado. Restaurar confere duplicidade |
| Numeração | Cadastros simultâneos de autores diferentes recebem números distintos |
| Paginação no servidor | Página, tamanho, ordenação, situações e contagens vêm do banco. Parâmetros inválidos recebem 400 |
| Resumo | Os indicadores do ano concordam com a listagem |

O [workflow de validação](../.github/workflows/validacao.yml) executa as verificações em pushes e pull requests com PostgreSQL isolado. Os testes de interface continuam manuais. Para reproduzir a demonstração, siga o roteiro do [Postman](API.md) e confira na interface os totais, os detalhes e o foco após fechar os diálogos com Esc.
