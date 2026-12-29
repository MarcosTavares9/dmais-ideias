# Banco de dados e regras do programa

O [DER](der.png) relaciona cada ficha em `ideas` aos seus eventos em `idea_status_history` (1:N). A tabela principal contém os campos abaixo.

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
| `status_reason` | text | Justificativa obrigatória na reprovação e na exclusão. Exclusões antigas podem estar sem motivo. |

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


## Instalação nova e migrações

[Voltar à instalação](INSTALACAO.md) · [Schema completo](../database/schema.sql) · [Diagrama vetorial](der.svg) · [PDF](der.pdf)

Em banco vazio, aplique somente o schema atual. O Compose e o script de instalação já fazem isso. Para inserir quatro fichas em vez da demonstração completa, crie apenas o schema manualmente e execute [seed.sql](../database/seed.sql) em seguida. A carga mínima só insere se a tabela estiver vazia. Já os três arquivos `seed-demo*` devem ser executados uma única vez.

### Atualizar uma base existente

Verifique a versão antes de alterar dados. Em psql, confira `\d ideas` e `\d idea_status_history`. Faça um backup com o cliente PostgreSQL e guarde-o fora do repositório.

```sh
pg_dump -h localhost -U ideias -d ideias_db -Fc -f ideias-antes.dump
```

| Estado encontrado | Próximo passo |
|---|---|
| UID, número gravado e `status_reason`, ainda sem histórico | 004, depois 005 e 006 |
| Histórico criado, ficha ainda aceita `cancelled` | 005 e 006 |
| Ficha com cinco situações e índice antigo `idx_ideas_author_re` | Somente 006 |
| `idx_ideas_author_date` e restrições `ck_history_previous` e `ck_history_new` presentes | Estrutura atual |

Execute apenas as linhas correspondentes às etapas pendentes. Cada script altera a estrutura em transação. Use uma janela sem gravações concorrentes e pare se aparecer um erro.

```sh
psql -X -v ON_ERROR_STOP=1 -h localhost -U ideias -d ideias_db -f database/migrations/004-avaliacao.sql
psql -X -v ON_ERROR_STOP=1 -h localhost -U ideias -d ideias_db -f database/migrations/005-reclassificar-canceladas.sql
psql -X -v ON_ERROR_STOP=1 -h localhost -U ideias -d ideias_db -f database/migrations/006-indice-e-historico.sql
```

No Compose, o banco não expõe uma porta no host. Para copiar um backup, execute `docker compose exec db pg_dump -U ideias -d ideias_db -Fc -f /tmp/antes.dump` e depois `docker compose cp db:/tmp/antes.dump ./ideias-antes.dump`. Para uma migração pendente, use o psql interno, por exemplo `docker compose exec db psql -X -v ON_ERROR_STOP=1 -U ideias -d ideias_db -f /sql/migrations/006-indice-e-historico.sql`.

A 004 registra a situação inicial. A 005 converte canceladas em reprovadas e conserva os motivos e eventos antigos. A 006 valida os valores de situação nos eventos e cria o índice parcial de RE normalizado e data. O histórico admite `cancelled` para leitura de eventos legados. Nenhuma ficha atual admite esse status.

### Concorrência e desempenho

A tabela preserva o RE original por ser um identificador com zeros à esquerda. O repositório normaliza o RE para verificar se já existe ficha do mesmo autor na mesma data. Uma trava transacional por esse par serializa tentativas simultâneas. A consulta de duplicatas e a gravação ocorrem na mesma transação. O usuário pode confirmar uma segunda ficha legítima com o UID do conflito mais recente. Uma restrição única sobre o par impediria essa exceção.

O índice `idx_ideas_author_date` atende a igualdade normalizada para fichas do programa. A busca por trecho pode exigir leitura de várias linhas. O PostgreSQL calcula a paginação, os totais por situação, as séries e os rankings. A interface agrupa totais diários nos intervalos do calendário e recebe até seis resumos de ficha para a semana. O cálculo da taxa usa as contagens da API.

### Scripts de versões anteriores

As bases com chave inteira possuem o roteiro [migrate-ideas-uid.sql](../database/migrate-ideas-uid.sql). As migrações 001, 002 e 003 documentam a inclusão de motivos e as versões de numeração calculada e gravada. Confira os pré-requisitos de cada script antes de migrar uma base antiga.

A numeração segue a ordem de inserção. Os dados fictícios podem ter datas de ficha anteriores às de outras fichas já digitadas. O utilitário [renumerar-por-data-da-ficha.sql](../database/renumerar-por-data-da-ficha.sql) é exclusivo para demonstração e altera os números existentes. Evite executá-lo em dados já divulgados.
