# D+Ideias | Cadastro de ideias de melhoria

MVP web que substitui a planilha da Gestão da Qualidade no programa **D+Ideias**. O operador digita as fichas de papel já preenchidas. Cada ideia recebe um **número único e sequencial** ("Ideia 1", "Ideia 2"...).

A tela inicial mostra indicadores, ranking e gráficos por semana, mês e ano. A distribuição por situação e a taxa de aprovação ajudam a acompanhar a avaliação das fichas. Na lista, o operador pode filtrar, ordenar, paginar e abrir os detalhes de cada ideia. O cadastro e a edição usam o mesmo formulário. Reprovar e excluir exigem motivo. É possível reabrir a análise ou restaurar uma ficha excluída. O sistema pede confirmação antes de registrar outra ficha do mesmo autor na mesma data.

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Banco | PostgreSQL 18 (SQL puro, sem ORM) |
| Backend | Node.js 22, Express 5, TypeScript, `pg`, Zod |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 com SCSS (estilos por componente e página), React Router |
| Testes | Vitest |

O projeto separa a interface React da API REST. Na organização MVC, React compõe a **View**, os controllers recebem as requisições e a camada de **Model** reúne os tipos, as regras dos serviços e o acesso ao PostgreSQL pelos repositórios.

## Entregáveis do teste

| Item | Onde |
|---|---|
| **DER** | [`docs/der.png`](docs/der.png) (também `.svg`, `.pdf` e a fonte `.dot`) |
| **SQL de criação** | [`database/schema.sql`](database/schema.sql) (+ [`seed.sql`](database/seed.sql) com dados fictícios, opcional) |
| **Código-fonte** | [`backend/`](backend) e [`frontend/`](frontend) |
| **Instruções de execução** | Este arquivo |

## Como executar

Use **Node.js 22.12 ou superior**, npm 10 ou superior, PostgreSQL 18 e o cliente `psql`. A instalação foi verificada no Linux com Node.js 22.23.5 e npm 10.9.9. Inicie os comandos de cada seção na raiz do repositório.

### 1. Banco de dados

Se você já tem uma base do D+Ideias, veja [Atualização de base existente](#atualização-de-base-existente). Para uma instalação nova, crie um usuário e um banco vazios. No Linux, execute os comandos abaixo com acesso administrativo ao PostgreSQL. O primeiro pede uma senha para o usuário `ideias`.

```bash
sudo -u postgres createuser --pwprompt ideias
sudo -u postgres createdb --owner=ideias ideias_db
```

Crie as duas tabelas, os índices e o gatilho de histórico. Execute uma vez. Se a tabela já existir, a transação falhará e preservará os dados existentes.

```bash
psql -X -v ON_ERROR_STOP=1 -h localhost -U ideias -d ideias_db -f database/schema.sql
```

#### Dados de demonstração opcionais

Você pode iniciar com a base vazia ou escolher **uma** das cargas. Para conferir apenas cadastro e listagem, o exemplo mínimo insere quatro fichas quando a tabela está vazia.

```bash
psql -X -v ON_ERROR_STOP=1 -h localhost -U ideias -d ideias_db -f database/seed.sql
```

Para testar os gráficos com dois anos de dados, use a carga completa no lugar de `seed.sql`. Após criar o schema em um banco vazio, execute uma única vez, na raiz do projeto.

```bash
psql -X -v ON_ERROR_STOP=1 -h localhost -U ideias -d ideias_db \
  -f database/seed-demo-2025.sql \
  -f database/seed-demo-2026-jan-jul.sql \
  -f database/seed-demo.sql
```

Resultado esperado da carga completa em banco vazio

| Período da ficha | Aprovadas | Reprovadas | Pendentes | Total |
|---|---:|---:|---:|---:|
| 2025 | 13 | 7 | 0 | 20 |
| Janeiro a novembro de 2026 | 44 | 18 | 0 | 62 |
| Dezembro de 2026 | 0 | 0 | 10 | 10 |
| **Total** | **57** | **25** | **10** | **92** |

Cada reprovação tem justificativa. Os três scripts `seed-demo*` adicionam linhas a cada execução. As datas são fixas. Se o ano atual for posterior a 2026, vá a **Por ano** e selecione 2025 ou 2026 para ver a distribuição. Confira a carga diretamente no banco com o comando abaixo.

```bash
psql -h localhost -U ideias -d ideias_db -c "SELECT status, count(*) FROM ideas GROUP BY status ORDER BY status"
```

### 2. Backend (API em `http://localhost:3000`)

```bash
cd backend
cp .env.example .env
npm ci
```

Em `backend/.env`, substitua a URL de exemplo pela conexão com o banco criado acima. Troque `SUA_SENHA` pela senha do usuário, codificando caracteres reservados da URL. Mantenha o arquivo local fora do Git.

```dotenv
DATABASE_URL=postgresql://ideias:SUA_SENHA@127.0.0.1:5432/ideias_db
```

No mesmo terminal, execute `npm run dev` e mantenha a API ativa. Em outro terminal, verifique a conexão com `curl http://127.0.0.1:3000/health`. A resposta esperada é `{"status":"ok","database":"ok"}`.

O arquivo [backend/.env.example](backend/.env.example) lista os valores padrão de `HOST`, `PORT`, tamanho do pool e tempos limite. Mantenha o host local para a demonstração. Para executar a versão compilada, use `npm run build && npm start` em `backend/` com a porta livre.

### 3. Frontend (`http://localhost:5173`)

Em outro terminal:

```bash
cd frontend
npm ci
npm run dev
```

O Vite encaminha as chamadas JSON de `/ideas` e `/health` para a API (`http://127.0.0.1:3000`; mude com a variável `DMAIS_BACKEND_URL`). Por isso o backend **não usa CORS** nem o prefixo `/api`.

### 4. Conferência rápida

1. Abra [a aplicação](http://localhost:5173) e clique em **Nova ideia**. Preencha o RE, os quatro textos e uma data até hoje. Salve e confira o número atribuído.
2. Em **Ideias**, escolha o ano da ficha ou **Todos** no campo de ano. Busque pelo RE e abra a ficha para conferir os seis campos.
3. Tente cadastrar outra ficha do mesmo RE na mesma data. O aviso permite voltar sem inserir outra linha.
4. No detalhe, inicie a análise e registre uma decisão. Confira o evento no histórico. A reprovação exige motivo.

### 5. Verificação técnica

```bash
# Na raiz do projeto, após instalar as dependências dos dois pacotes
npm --prefix backend run typecheck
npm --prefix frontend run typecheck
npm --prefix backend test    # 70 testes de validação
npm --prefix frontend test   # 32 testes de formatação, períodos, ordenação e paginação
npm --prefix backend run build
npm --prefix frontend run build
```

## Banco de dados

O [DER](docs/der.png) relaciona cada ficha em `ideas` aos seus eventos em `idea_status_history` (1:N). A tabela principal contém os campos abaixo.

| Coluna | Tipo | Observações |
|---|---|---|
| `uid` | uuid | Chave primária, aleatória. Usada nas URLs |
| `idea_number` | integer | Único, `GENERATED ALWAYS AS IDENTITY`. É o "Ideia N" exibido |
| `author_re` | text | Só dígitos. Mantém a grafia original. O sistema considera `000542` e `542` o mesmo autor |
| `improvement_area` | text | O que pode ser melhorado |
| `current_process` | text | Como é feito hoje |
| `proposed_improvement` | text | Como pode ser melhorado |
| `expected_benefit` | text | Qual é o benefício |
| `idea_date` | date | **Data da ficha** (a que está no papel) |
| `created_at` / `updated_at` | timestamptz | Quando foi digitada e quando foi alterada |
| `status` | text | `pending`, `in_review`, `approved`, `rejected` ou `deleted` |
| `status_reason` | text | Justificativa obrigatória na reprovação e na exclusão. Retiradas antigas podem estar sem motivo. |

O banco gera `uid` para as URLs e `idea_number` para a numeração exibida. Cadastros simultâneos recebem números distintos. Uma transação que falha pode deixar lacunas. A exclusão lógica preserva a ficha e o número.

A data no papel (`idea_date`) orienta os filtros e indicadores. A data de digitação (`created_at`) pode ser posterior. As restrições do banco impedem RE com letras, textos obrigatórios em branco e datas infinitas. A API verifica também limites de tamanho, datas futuras e transições de situação.

### Histórico de situações

O gatilho `log_idea_status` registra a inserção e cada mudança de situação na mesma transação da ficha. Uma edição apenas de texto mantém o histórico de situações inalterado.

| Coluna em `idea_status_history` | Uso |
|---|---|
| `uid` | UUID do evento |
| `idea_uid` | Chave estrangeira para `ideas.uid` |
| `previous_status`, `new_status` | Situações anterior e nova. A primeira pode ser nula |
| `reason` | Motivo registrado no evento, quando houver |
| `recorded_at` | Instante do registro |
| `initial_snapshot` | Identifica o estado inicial importado de uma base anterior ao histórico |

Na carga completa, fichas decididas já entram com a situação final. O histórico registra a carga sem simular etapas anteriores. A API exige motivo para excluir. O banco aceita exclusões antigas sem motivo.

## Avaliação das fichas

Uma ficha nasce pendente. No detalhe, use **Iniciar análise** para liberar a decisão. A API retorna 409 se a transição for incompatível com o estado atual. Os exemplos abaixo usam `PATCH /ideas/:uid`, exceto a exclusão.

| Ação | Situação de origem | JSON de exemplo |
|---|---|---|
| Iniciar ou reabrir análise | Pendente, aprovada ou reprovada | `{"status":"in_review"}` |
| Aprovar | Em análise | `{"status":"approved"}` |
| Reprovar | Em análise | `{"status":"rejected","reason":"Custo superior ao orçamento"}` |
| Excluir com DELETE | Pendente ou em análise | `{"reason":"Cadastro duplicado"}` |
| Restaurar como pendente | Excluída | `{"status":"pending"}` |

A edição de uma ficha decidida exige reabrir a análise. O histórico preserva as decisões e os motivos, inclusive após a reabertura. O banco grava cada evento na mesma transação da alteração. Sem autenticação, o histórico registra o que mudou e quando, sem identificar o operador.

### Painel e lista

| Área | Como interpretar |
|---|---|
| Programa e situação das ideias | Ano atual até hoje. Em **Por ano**, clique numa barra para selecionar outro ano. Os totais, a taxa e os links mantêm esse ano ao detalhar meses ou semanas |
| Semana e mês | Até hoje no ano corrente. Nos anos anteriores, até 31 de dezembro, com início da semana na segunda-feira e limite no começo do ano |
| Taxa de aprovação | Aprovadas divididas pela soma de aprovadas e reprovadas. Sem decisões, aparece um traço |
| Ranking | Participações ou aprovações. Começa no mês, mostra o histórico na visão geral por ano e acompanha o período detalhado |
| Lista | Abre no ano mais recente com fichas. **Todos** em situação seleciona as quatro situações do programa. **Excluídas** é independente e começa desmarcada |

No gráfico **Por mês**, a primeira e a última semana respeitam os limites do mês e a data de hoje. O detalhe, o ranking e os links de cada barra usam o mesmo intervalo inclusivo. Por exemplo, a última barra de novembro de 2026 cobre apenas 30/11. A primeira de dezembro cobre 01/12 a 06/12. Na visão **Por semana**, uma semana pode atravessar dois meses.

Os indicadores usam a situação atual e a data da ficha, excluindo fichas apagadas logicamente. Clique em uma situação ou na quantidade do ranking para abrir a lista filtrada.

### Atualização de base existente

Faça backup antes de alterar uma instalação antiga. Verifique as colunas e restrições com `psql -h localhost -U ideias -d ideias_db -c '\d ideas'`. Aplique somente as migrações pendentes, em ordem, e use versões compatíveis da API e da interface.

| Estado da base | Ação |
|---|---|
| UID, número gravado, `status_reason` e situação `active`, sem histórico | Aplicar 004 e depois 005 |
| Histórico existente e restrição de situação ainda aceita `cancelled` | Aplicar apenas 005 |
| Schema atual com cinco situações e histórico | Nenhuma das duas |

```bash
# Execute apenas as linhas indicadas para a sua versão
psql -X -v ON_ERROR_STOP=1 -h localhost -U ideias -d ideias_db -f database/migrations/004-avaliacao.sql
psql -X -v ON_ERROR_STOP=1 -h localhost -U ideias -d ideias_db -f database/migrations/005-reclassificar-canceladas.sql
```

A 004 transforma fichas ativas em pendentes e registra a situação inicial. A 005 reclassifica canceladas como reprovadas, preserva o motivo existente e indica quando ele faltava. Eventos antigos de cancelamento continuam visíveis. O tipo `HistoricalStatus` permite ler `cancelled` no histórico em ambos os pacotes. Esse valor não é aceito como nova situação da ficha. Em instalações novas, o schema já contém essas mudanças.

## API

As rotas ficam na raiz. Envie os corpos em JSON com campos em `camelCase` e o cabeçalho `Content-Type: application/json`.

| Método e rota | Função |
|---|---|
| `GET /health` | Estado da API e do banco |
| `GET /ideas` | Lista (no programa por padrão), da maior para a menor numeração |
| `GET /ideas/:uid` | Detalhe e histórico em `history`, do mais recente ao mais antigo |
| `POST /ideas` | Cadastra. Responde `201`, ou `409` se já houver ficha do mesmo autor na mesma data |
| `PUT /ideas/:uid` | Corrige uma ficha pendente ou em análise |
| `PATCH /ideas/:uid` | Altera a situação conforme a tabela acima. Motivos têm até 500 caracteres. O valor legado `active` restaura como pendente. |
| `GET /ideas/summary` | Contagens por situação em `counts`, 12 semanas, 6 meses, rankings do mês em `topAuthors` e `approvedAuthors` e anos disponíveis |
| `DELETE /ideas/:uid` | Exclusão lógica (duplicata ou erro de digitação). Corpo obrigatório: `{"reason":"..."}` (**motivo**, até 500 caracteres) |

Corpo de `POST` e `PUT`: `authorRe`, `improvementArea`, `currentProcess`, `proposedImprovement`, `expectedBenefit`, `ideaDate` (`AAAA-MM-DD`).

**Filtros de `GET /ideas`** (opcionais, combinados): `authorRe` (busca por trecho, em qualquer posição: `42` encontra `000542` e `004042`), `authorMatch=exact` (exige `authorRe` e compara o RE completo sem zeros iniciais), `ideaDate`, `dateFrom` e `dateTo`, `ideaNumber`, `status`.

```bash
curl 'http://localhost:3000/ideas?authorRe=000542&ideaDate=2026-12-10'
```

O filtro `status` aceita as cinco situações, `active` (padrão da API, sem excluídas) e `all` (inclui excluídas). A interface consulta `status=all` para calcular as contagens e aplica a seleção de situações no navegador. **Limpar** restaura Todos e o ano mais recente. O seletor de ano usa `years` do resumo, que inclui todas as situações. Ao selecionar um ano, o frontend combina seus limites com o período informado e envia `dateFrom` e `dateTo` inclusivos. A busca por RE também encontra o número completo com ou sem zeros à esquerda.

Ao clicar na quantidade de ideias no ranking, a lista mostra as fichas daquele autor no período indicado. O ranking geral abrange o histórico até hoje. O campo **RE do autor (exato)** volta à busca por trecho quando o operador edita o RE.

```bash
curl 'http://localhost:3000/ideas?authorRe=4000&authorMatch=exact&dateFrom=2025-01-01&dateTo=2025-12-31'
```

**Ficha repetida (409).** Se já existe ficha **no programa** do mesmo RE e data, a API responde `409` com `existingIdeas` (todas as fichas encontradas). Para cadastrar mesmo assim, reenvie o pedido com o cabeçalho `X-Confirm-Existing-Uid` com o valor de `existingUid`. A tela faz isso com o botão "Cadastrar mesmo assim". A restauração também pede confirmação em caso de conflito. Na edição, o aviso só aparece quando muda o autor ou a data. Alterar apenas os zeros iniciais mantém o mesmo autor.

Limites: RE até 64 dígitos · cada texto até 5.000 caracteres · corpo até 128 KiB. Campos não previstos são recusados.

## Estrutura

```
backend/src/
  routes/  controllers/  services/  repositories/   camadas do MVC
  validators/  models/  errors/  middlewares/        validação, tipos e erros
  config/  database/                                 ambiente e pool do PostgreSQL
frontend/src/
  pages/        painel, listagem, detalhes, página não encontrada
  components/   formulário, diálogos, gráficos, ranking, filtros, tabela e histórico
  services/     cliente tipado da API
  lib/          datas, períodos, ranking, formatação, ordenação e paginação
database/       schema.sql, seed.sql, seed-demo.sql, seed-demo-2025.sql, seed-demo-2026-jan-jul.sql, migrate-ideas-uid.sql, migrations/
docs/           DER
```

### TypeScript, componentes e estilos

Os dois pacotes usam TypeScript com `strict` e `noUncheckedIndexedAccess`. A interface usa `.tsx` para JSX e `.ts` para funções e comunicação com a API.

| Área | Responsabilidades |
|---|---|
| Painel | [dashboard.ts](frontend/src/lib/dashboard.ts) define os intervalos e as séries com [periods.ts](frontend/src/lib/periods.ts). `BarChart`, `ReviewOverview`, `AuthorRanking` e `WeeklyIdeas` exibem gráficos, situações, ranking e fichas da semana |
| Lista | `StatusFilterMenu` controla a seleção de situações. `IdeaTable` apresenta tabela e cartões de celular. `Pagination` controla a navegação e o tamanho da página |
| Detalhe | `IdeaActions` apresenta as ações disponíveis e `IdeaActionDialog` pede confirmação ou motivo. `IdeaHistory` apresenta os eventos com `StatusBadge` |
| Cadastro e edição | `IdeaFormModal` reutiliza `IdeaForm` nos dois fluxos. `DuplicateDialog` apresenta as fichas já existentes |

Os estilos de páginas e componentes ficam em arquivos Sass com sintaxe SCSS. [index.css](frontend/src/index.css) concentra a entrada do Tailwind, a paleta e as regras globais. No JSX, o gráfico e o ranking calculam a altura e a largura das barras a partir dos dados.

## Premissas e limitações

- **Sem autenticação** (fora do escopo do enunciado). Qualquer pessoa com acesso à API pode editar, avaliar e excluir. O `uid` dificulta adivinhar endereços, mas **não é controle de acesso**. Use apenas dados fictícios.
- **RE** aceita de 1 a 64 dígitos. A ficha conserva os zeros à esquerda. A verificação de duplicidade e o ranking ignoram esses zeros, inclusive em cadastros simultâneos.
- **Data da ficha** pode ser até hoje no fuso `America/Sao_Paulo`. O formulário e a API bloqueiam datas futuras no cadastro e na edição. Fichas futuras preexistentes continuam disponíveis na lista para correção e ficam fora dos indicadores até a data informada.
- **Numeração:** começa em 1. Para continuar a da planilha atual: `ALTER TABLE ideas ALTER COLUMN idea_number RESTART WITH N;`.
- **Paginação feita no navegador** (10, 15, 25, 50, 100 ou 200 por página): a API devolve todas as fichas da busca, aceitável para o volume de um MVP.
- **Sem CORS:** em desenvolvimento o proxy do Vite resolve. Ao hospedar o build, configure o servidor para devolver o HTML da SPA nas navegações e encaminhar os pedidos JSON à API, como em [vite.config.ts](frontend/vite.config.ts).
- **Testes de integração com o banco** ainda não estão automatizados; a regra de ficha repetida e os filtros foram verificados manualmente em um esquema temporário do PostgreSQL.

### Scripts para versões anteriores e demonstração

- `database/migrations/002-numero-calculado.sql` e `003-numero-gravado.sql`: o número chegou a ser calculado por view (002) e voltou a ser coluna (003). Quem criou o banco em qualquer uma das duas versões intermediárias deve rodar a 003 (grava o número de cada ficha, sem mudar nenhum, e remove a view). Instalações novas só usam o `schema.sql`.
- `database/migrations/001-motivo-cancelamento-exclusao.sql` serve a quem criou o banco antes do motivo de cancelamento e exclusão (adiciona a coluna `status_reason`, sem apagar dados; pode rodar de novo). Instalações novas já vêm com ela no `schema.sql`.
- `database/seed-demo.sql` é opcional: 50 ideias fictícias (10 por mês, de agosto a dezembro de 2026) para ver o gráfico. Rode uma vez só.
- `database/seed-demo-2025.sql` é opcional: mais 20 ideias fictícias em 2025, para mostrar o gráfico "Por ano". Rode uma vez só.
- `database/seed-demo-2026-jan-jul.sql` é opcional: 22 ideias fictícias de janeiro a julho de 2026, para completar o ano. Rode uma vez só.
- **Seeds de demonstração e numeração:** o número segue a ordem de cadastro, e dentro de cada seed as linhas não estão em ordem de data. Para o Nº 1 ser a ficha mais antiga e os números crescerem até dezembro de 2026, rode (sem o `seed.sql`) `seed-demo-2025.sql`, `seed-demo-2026-jan-jul.sql` e `seed-demo.sql`, e por último `database/renumerar-por-data-da-ficha.sql`, que renumera pela data da ficha (leia o aviso no arquivo; só para dados de demonstração).
- `database/migrate-ideas-uid.sql` serve apenas a quem tem a versão antiga da tabela (com `id`). Instalações novas usam só o `schema.sql`.
