# Instalação local

[Início](../README.md) · [API e Postman](API.md) · [Banco e migrações](BANCO.md)

Escolha **um** caminho. O Docker Compose é o mais curto para avaliar o projeto. Use a instalação manual se quiser alterar o código com recarregamento automático.

## 1. Preparar o computador

Baixe o ZIP do projeto e extraia a pasta, ou clone o repositório com uma conta autorizada. Abra o diretório que contém `compose.yaml`, `backend` e `frontend`. Para a primeira execução, mantenha a internet conectada.

### Windows

1. Instale o [Docker Desktop para Windows](https://docs.docker.com/desktop/setup/install/windows-install/). Se o instalador solicitar WSL 2, siga a configuração indicada pelo Docker e reinicie o computador se solicitado.
2. Abra o Docker Desktop e aguarde o mecanismo de contêineres Linux ficar pronto.
3. No Explorador de Arquivos, entre na pasta do projeto. Clique na barra de endereço, digite `powershell` e pressione Enter.
4. Execute os comandos da seção 2. Use o PowerShell na mesma pasta para parar a aplicação.

### macOS

1. Em **Sobre Este Mac**, confira se o processador é Apple Silicon ou Intel. Instale o [Docker Desktop para o seu processador](https://docs.docker.com/desktop/setup/install/mac-install/).
2. Abra o Docker pelo diretório Aplicativos e aguarde a inicialização.
3. Abra o Terminal, digite `cd ` com espaço, arraste a pasta extraída para a janela e pressione Enter. Continue na seção 2.

### Linux

1. Instale o [Docker Engine](https://docs.docker.com/engine/install/) e o [plugin Compose](https://docs.docker.com/compose/install/linux/) da sua distribuição ou use o [Docker Desktop para Linux](https://docs.docker.com/desktop/setup/install/linux/).
2. Abra o terminal na pasta que contém o arquivo `compose.yaml`.
3. Com Docker Engine gerenciado pelo systemd, se o serviço estiver parado, execute `sudo systemctl start docker`. Caso seu usuário precise de privilégios para o Docker, use `sudo docker compose` nos comandos correspondentes.

## 2. Subir a aplicação com Docker

Verifique se o Docker está acessível. O primeiro comando precisa mostrar o servidor, além do cliente. Use Compose v2 atualizado.

```sh
docker version
docker compose version
```

Na raiz do projeto, execute este comando nos três sistemas.

```sh
docker compose up -d --build --wait
```

A primeira execução baixa as imagens, compila a aplicação, cria o PostgreSQL 18 com o banco `ideias_db` e carrega 92 fichas fictícias. O serviço `app` serve a interface e a API na mesma porta. O serviço `db` fica na rede interna do Compose. Não é preciso criar um arquivo de ambiente neste caminho.

Abra [a aplicação](http://localhost:5173/) e [a verificação do banco](http://localhost:5173/health). O resultado esperado é `{"status":"ok","database":"ok"}`. Para conferir a carga inicial, execute antes de cadastrar outras fichas.

```sh
docker compose exec db psql -U ideias -d ideias_db -c "SELECT status, count(*) FROM ideas GROUP BY status ORDER BY status;"
```

| Situação | Quantidade |
|---|---:|
| approved | 57 |
| pending | 10 |
| rejected | 25 |

As fichas são de 2025 e 2026. O painel começa no ano corrente. Para verificar os dados de outro ano, selecione **Por ano** e clique na barra desejada.

### Uso diário e solução de problemas

| Preciso de | Comando ou ação |
|---|---|
| Conferir os serviços | `docker compose ps` |
| Ver por que a inicialização falhou | `docker compose logs --tail=80 db app` |
| Parar preservando dados | `docker compose stop` |
| Voltar a executar | `docker compose up -d --wait` |
| Atualizar código após mudanças | `docker compose up -d --build --wait` |
| Comando não reconhecido | Abra o Docker Desktop e um terminal novo. Confira `docker compose version` |
| Arquivo de configuração ausente | Confirme se o terminal está no diretório de `compose.yaml` |
| Dados diferentes do exemplo | O volume é persistente. Os scripts iniciais só rodam em um volume novo |

**Porta 5173 ocupada.** Para usar 5174 sem interromper outro projeto, crie na raiz um arquivo de texto chamado `.env` com a linha abaixo. Se o arquivo já existir, edite apenas essa variável.

```dotenv
APP_PORT=5174
```

Execute o comando de inicialização e abra [localhost na porta 5174](http://localhost:5174). Altere também `baseUrl` na coleção Postman.

**Segunda instalação limpa.** Para testar do zero preservando a anterior, use a porta alternativa e um nome de projeto diferente, por exemplo `docker compose -p dmais-segunda up -d --build --wait`. Use o mesmo `-p dmais-segunda` nos comandos seguintes dessa cópia.

Os dados e as credenciais do Compose são de demonstração local. O volume persiste após parar a aplicação. Para usar um volume de uma versão anterior, veja [migrações](BANCO.md) antes de atualizar.

## 3. Alternativa sem Docker

Siga as etapas na ordem: **(1)** programas, **(2)** banco, **(3)** backend, **(4)** frontend, **(5)** conferência. Cada etapa depende da anterior. Os comandos partem da raiz do projeto, a pasta que contém `compose.yaml`, `backend` e `frontend`.

### Etapa 1. Instalar os programas

Instale [Node.js](https://nodejs.org/en/download) 22.12 ou superior com npm 10 ou superior e [PostgreSQL 18](https://www.postgresql.org/download/) com o cliente psql. Inicie o serviço do PostgreSQL. Confira `node -v`, `npm -v` e `psql --version`.

### Etapa 2. Criar o banco com dados de demonstração

O [script de instalação](../database/setup.sql) cria a conta `ideias`, cria o banco, as tabelas, o histórico e as 92 fichas. Ele pede **uma senha nova duas vezes** (digite a mesma, sem ver os caracteres) e você a usará na etapa 3. Use um administrador local com permissão de criar usuários e bancos. O script para se o usuário ou o banco já existir. Em uma base existente, consulte [Banco e migrações](BANCO.md).

**Windows, PowerShell**. Use a senha administrativa definida na instalação do PostgreSQL quando o psql pedir autenticação. Substitua o diretório se a instalação estiver em outro local.

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -X -U postgres -h localhost -d postgres -f database/setup.sql
```

**macOS, Terminal**. Com o PostgreSQL administrado pelo usuário do macOS, use o primeiro comando abaixo. Se o instalador criou o administrador `postgres`, use `psql -X -h localhost -U postgres -d postgres -f database/setup.sql` em seu lugar.

```sh
psql -X -d postgres -f database/setup.sql
```

**Linux, Terminal**. Se você tem a senha do administrador `postgres`, use o comando curto, igual ao do macOS.

```bash
psql -X -h localhost -U postgres -d postgres -f database/setup.sql
```

Se o Ubuntu ou Debian só aceita o administrador pelo sistema, use estes três comandos. O primeiro pede a senha nova de `ideias`. O último pede essa mesma senha para carregar as tabelas e as fichas.

```bash
sudo -u postgres createuser --pwprompt ideias
sudo -u postgres createdb --owner=ideias ideias_db
psql -X -v ON_ERROR_STOP=1 -h localhost -U ideias -d ideias_db -f database/schema.sql -f database/seed-demo-2025.sql -f database/seed-demo-2026-jan-jul.sql -f database/seed-demo.sql
```

No fim, o psql mostra `fichas | 92`. Esse é o sinal de que o banco está pronto.

### Etapa 3. Subir o backend

Abra um terminal na raiz e execute os comandos abaixo. No PowerShell, use `Copy-Item .env.example .env` no lugar de `cp .env.example .env`. Preserve seu `.env` caso já exista.

```sh
cd backend
cp .env.example .env
npm ci
```

Abra `backend/.env` em um editor. Defina a conexão com a senha da conta `ideias`. Codifique caracteres reservados de URL como `@` (`%40`) e `#` (`%23`). O arquivo [de exemplo](../backend/.env.example) explica as demais opções.

```dotenv
DATABASE_URL=postgresql://ideias:SUA_SENHA@127.0.0.1:5432/ideias_db
```

No mesmo terminal, execute `npm run dev`. Deixe-o aberto e confira [a saúde da API](http://127.0.0.1:3000/health). Se o PowerShell bloquear `npm.ps1`, use `npm.cmd` em vez de `npm`.

### Etapa 4. Subir o frontend

Mantenha o backend aberto e abra outro terminal na raiz do projeto.

```sh
cd frontend
npm ci
npm run dev
```

Abra o endereço que o Vite exibir, normalmente [localhost:5173](http://localhost:5173). O Vite encaminha as chamadas JSON para a porta 3000. Se mudou a porta do backend, configure `DMAIS_BACKEND_URL` em `frontend/.env`. Para encerrar, use Ctrl+C em cada terminal.

### Etapa 5. Conferir

1. Abra [a saúde da API](http://127.0.0.1:3000/health). O esperado é `{"status":"ok","database":"ok"}`.
2. Abra [localhost:5173](http://localhost:5173). A tela inicial deve mostrar o painel com as 92 fichas de demonstração.
3. Se o banco responder `ok` mas a lista vier vazia, o `DATABASE_URL` aponta para outro banco. Se a API não subir, confira a senha e se o PostgreSQL está ligado na porta 5432.
