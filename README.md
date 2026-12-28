# D+Ideias — Cadastro de ideias de melhoria

MVP web que substitui a planilha da Gestão da Qualidade no programa **D+Ideias**. O operador digita as fichas de papel já preenchidas. Cada ideia recebe um **número único e sequencial** ("Ideia 1", "Ideia 2"...).

**Funcionalidades:** tela inicial com resumo e gráfico por semana e por mês (clique na barra para ver as semanas de um mês e os dias de uma semana) · listagem com busca e ordenação · duas páginas (listagem e detalhes), com nova ideia e edição em modal · detalhes · nova ideia · edição · cancelamento por desistência e exclusão lógica, ambos com **motivo obrigatório** · **restaurar** ideias retiradas · aviso de ficha repetida. Funciona em computador e em celular.

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Banco | PostgreSQL 18 (SQL puro, sem ORM) |
| Backend | Node.js 22, Express 5, TypeScript, `pg`, Zod |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 com SCSS (um `.scss` ao lado de cada componente e página), React Router |
| Testes | Vitest |

Arquitetura **MVC**: no backend, `routes → controllers → services → repositories` (+ `validators` e `models`); no frontend, as páginas e componentes React são a View.

## Entregáveis do teste

| Item | Onde |
|---|---|
| **DER** | [`docs/der.png`](docs/der.png) (também `.svg`, `.pdf` e a fonte `.dot`) |
| **SQL de criação** | [`database/schema.sql`](database/schema.sql) (+ [`seed.sql`](database/seed.sql) com dados fictícios, opcional) |
| **Código-fonte** | [`backend/`](backend) e [`frontend/`](frontend) |
| **Instruções de execução** | Este arquivo |

## Como executar

**Pré-requisitos:** Node.js 22 ou superior e PostgreSQL 18 (versões anteriores a partir da 13 devem servir, pois só usam `gen_random_uuid()` e colunas `IDENTITY`, mas só foi testado na 18).

### 1. Banco de dados

Crie um usuário e um banco (ajuste os nomes e a senha; use um superusuário do Postgres):

```bash
sudo -u postgres psql -c "CREATE ROLE ideias LOGIN PASSWORD 'escolha-uma-senha';"
sudo -u postgres psql -c "CREATE DATABASE ideias_db OWNER ideias;"
```

Crie a tabela (e, se quiser, 4 ideias fictícias). Rode **uma vez**, em banco vazio:

```bash
psql -X -v ON_ERROR_STOP=1 -h localhost -U ideias -d ideias_db -f database/schema.sql
psql -X -v ON_ERROR_STOP=1 -h localhost -U ideias -d ideias_db -f database/seed.sql
```

O `schema.sql` roda em uma transação e **falha, sem apagar nada**, se a tabela já existir. O `seed.sql` só insere se a tabela estiver vazia.

### 2. Backend (API em `http://localhost:3000`)

```bash
cd backend
cp .env.example .env     # edite DATABASE_URL com o usuário, a senha e o banco criados
npm install
npm run dev
```

Confira: `curl http://localhost:3000/health` deve responder `{"status":"ok","database":"ok"}`.

Variáveis (`backend/.env`): `DATABASE_URL` (obrigatória), `PORT` (3000), `HOST` (`127.0.0.1`: só a própria máquina; a API não tem autenticação), `DB_POOL_MAX`, `DB_CONNECTION_TIMEOUT_MS`, `DB_QUERY_TIMEOUT_MS`. Produção local: `npm run build && npm start`.

### 3. Frontend (`http://localhost:5173`)

Em outro terminal:

```bash
cd frontend
npm install
npm run dev
```

O Vite encaminha as chamadas JSON de `/ideas` e `/health` para a API (`http://127.0.0.1:3000`; mude com a variável `DMAIS_BACKEND_URL`). Por isso o backend **não usa CORS** nem o prefixo `/api`.

### 4. Testes

```bash
cd backend  && npm test    # validações da API (59 testes)
cd frontend && npm test    # funções de formatação
```

## Banco de dados

Uma única tabela, `ideas` (veja o [DER](docs/der.png)):

| Coluna | Tipo | Observações |
|---|---|---|
| `uid` | uuid | Chave primária, aleatória. Usada nas URLs |
| `idea_number` | integer | Único, `GENERATED ALWAYS AS IDENTITY`. É o "Ideia N" exibido |
| `author_re` | text | Só dígitos. Texto para preservar zeros (`000542` ≠ `542`) |
| `improvement_area` | text | O que pode ser melhorado |
| `current_process` | text | Como é feito hoje |
| `proposed_improvement` | text | Como pode ser melhorado |
| `expected_benefit` | text | Qual é o benefício |
| `idea_date` | date | **Data da ficha** (a que está no papel) |
| `created_at` / `updated_at` | timestamptz | Quando foi digitada e quando foi alterada |
| `status` | text | `active`, `cancelled` ou `deleted` |
| `status_reason` | text | Motivo informado ao cancelar ou excluir (obrigatório na tela e na API; vazio em ideias ativas e antigas) |

Decisões:
- O número vem de uma **identidade do banco**, não de `MAX(id)+1`, então não duplica em cadastros simultâneos. Falhas podem deixar lacunas na numeração; é normal.
- `idea_date` é separada de `created_at`, pois as fichas são recolhidas todo mês.
- **Restrições `CHECK`** impedem texto em branco (inclusive espaço não separável), RE com letras e datas infinitas, mesmo em inserções diretas no banco.
- Cancelar e excluir **não apagam a linha**: mudam o `status`, preservando o histórico.

## API

JSON em `camelCase`, rotas na raiz.

| Método e rota | Função |
|---|---|
| `GET /health` | Estado da API e do banco |
| `GET /ideas` | Lista (ativas por padrão), da maior para a menor numeração |
| `GET /ideas/:uid` | Detalhe |
| `POST /ideas` | Cadastra. Responde `201`, ou `409` se já houver ficha do mesmo autor na mesma data |
| `PUT /ideas/:uid` | Corrige uma ficha ativa |
| `PATCH /ideas/:uid` | `{"status":"cancelled","reason":"..."}`: desistência do autor (o **motivo é obrigatório**, até 500 caracteres). `{"status":"active"}`: restaura uma ideia cancelada ou excluída |
| `GET /ideas/summary` | Resumo da tela inicial: totais, 12 semanas, 6 meses e ranking de RE do mês |
| `DELETE /ideas/:uid` | Exclusão lógica (duplicata ou erro de digitação). Corpo obrigatório: `{"reason":"..."}` (**motivo**, até 500 caracteres) |

Corpo de `POST` e `PUT`: `authorRe`, `improvementArea`, `currentProcess`, `proposedImprovement`, `expectedBenefit`, `ideaDate` (`AAAA-MM-DD`).

**Filtros de `GET /ideas`** (opcionais, combinados): `authorRe` (busca por trecho, em qualquer posição: `42` encontra `000542` e `004042`), `ideaDate`, `dateFrom` e `dateTo`, `ideaNumber`, `status`.

```bash
curl 'http://localhost:3000/ideas?authorRe=000542&ideaDate=2026-12-28'
```

**Ficha repetida (409).** Se já existe ficha **ativa** do mesmo RE e data, a API responde `409` com `existingIdeas` (todas as fichas encontradas). Para cadastrar mesmo assim, reenvie o pedido com o cabeçalho `X-Confirm-Existing-Uid` com o valor de `existingUid`. A tela faz isso com o botão "Cadastrar mesmo assim". Na edição, a pergunta só aparece quando RE ou data mudam.

Limites: RE até 64 dígitos · cada texto até 5.000 caracteres · corpo até 128 KiB. Campos não previstos são recusados.

## Estrutura

```
backend/src/
  routes/  controllers/  services/  repositories/   camadas do MVC
  validators/  models/  errors/  middlewares/        validação, tipos e erros
  config/  database/                                 ambiente e pool do PostgreSQL
frontend/src/
  pages/        listagem, detalhes, nova ideia, edição
  components/   formulário, aviso de duplicidade, janela, etiquetas
  services/     cliente tipado da API
  lib/          formatação de datas e textos
database/       schema.sql, seed.sql, seed-demo.sql, seed-demo-2025.sql, seed-demo-2026-jan-jul.sql, migrate-ideas-uid.sql, migrations/
docs/           DER
```

## Premissas e limitações

- **Sem autenticação** (fora do escopo do enunciado). Qualquer pessoa com acesso à API pode editar, cancelar e excluir. O `uid` dificulta adivinhar endereços, mas **não é controle de acesso**. Use apenas dados fictícios.
- **RE:** assumido como número com 1 a 64 dígitos. **Datas futuras** não são bloqueadas, pois o enunciado não define a regra.
- **Numeração:** começa em 1. Para continuar a da planilha atual: `ALTER TABLE ideas ALTER COLUMN idea_number RESTART WITH N;`.
- **Paginação feita no navegador** (10, 15, 25 ou 50 por página): a API devolve todas as fichas da busca, aceitável para o volume de um MVP.
- **Sem CORS:** em desenvolvimento o proxy do Vite resolve. Para servir o build do frontend separadamente, será preciso um proxy reverso ou configurar CORS.
- **Testes de integração com o banco** ainda não estão automatizados; a regra de ficha repetida e os filtros foram verificados manualmente em um esquema temporário do PostgreSQL.
- `database/migrations/002-numero-calculado.sql` e `003-numero-gravado.sql`: o número chegou a ser calculado por view (002) e voltou a ser coluna (003). Quem criou o banco em qualquer uma das duas versões intermediárias deve rodar a 003 (grava o número de cada ficha, sem mudar nenhum, e remove a view). Instalações novas só usam o `schema.sql`.
- `database/migrations/001-motivo-cancelamento-exclusao.sql` serve a quem criou o banco antes do motivo de cancelamento e exclusão (adiciona a coluna `status_reason`, sem apagar dados; pode rodar de novo). Instalações novas já vêm com ela no `schema.sql`.
- `database/seed-demo.sql` é opcional: 50 ideias fictícias (10 por mês, de agosto a dezembro de 2026) para ver o gráfico. Rode uma vez só.
- `database/seed-demo-2025.sql` é opcional: mais 20 ideias fictícias em 2025, para mostrar o gráfico "Por ano". Rode uma vez só.
- `database/seed-demo-2026-jan-jul.sql` é opcional: 22 ideias fictícias de janeiro a julho de 2026, para completar o ano. Rode uma vez só.
- **Seeds de demonstração e numeração:** o número segue a ordem de cadastro, e dentro de cada seed as linhas não estão em ordem de data. Para o Nº 1 ser a ficha mais antiga e os números crescerem até dezembro de 2026, rode (sem o `seed.sql`) `seed-demo-2025.sql`, `seed-demo-2026-jan-jul.sql` e `seed-demo.sql`, e por último `database/renumerar-por-data-da-ficha.sql`, que renumera pela data da ficha (leia o aviso no arquivo; só para dados de demonstração).
- `database/migrate-ideas-uid.sql` serve apenas a quem tem a versão antiga da tabela (com `id`). Instalações novas usam só o `schema.sql`.
