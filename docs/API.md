# D+Ideias | API e Postman

[Início](../README.md) · [Instalação](INSTALACAO.md) · [Coleção Postman](Dmais-Ideias.postman_collection.json)

## Teste guiado

1. Inicie a aplicação e abra o Postman Desktop. Em **Import**, escolha o arquivo `docs/Dmais-Ideias.postman_collection.json` da pasta do projeto.
2. Use a variável de coleção `baseUrl` com o valor `http://localhost:5173`. Se alterou a porta do Compose, atualize a variável. Na instalação manual também funciona `http://127.0.0.1:3000` para acessar a API diretamente.
3. Em uma base de demonstração limpa, envie as chamadas 01 a 15 em ordem. A partir da 04 o roteiro grava uma ficha fictícia. A coleção guarda o UID criado e interrompe a execução em caso de erro. Não rode a sequência em dados reais.
4. Para testar só uma chamada, copie a URL do bloco. Substitua `{{ideaUid}}` pelo UUID real ou crie a variável no Postman. Se houver JSON, selecione **Body → raw → JSON**. Use `Accept: application/json` e, para enviar um corpo, `Content-Type: application/json`.

A navegação HTML em `/ideas` abre a tela React. O Postman recebe JSON. Não há prefixo `/api` nem autenticação na demonstração local.

| Método | Rotas | Finalidade |
|---|---|---|
| ![GET](get.svg) | `/health`, `/ideas`, `/ideas/summary`, `/ideas/:uid` | Consultar |
| ![POST](post.svg) | `/ideas` | Cadastrar |
| ![PUT](put.svg) | `/ideas/:uid` | Substituir os dados da ficha |
| ![PATCH](patch.svg) | `/ideas/:uid` | Avaliar, reabrir ou restaurar |
| ![DELETE](delete.svg) | `/ideas/:uid` | Excluir com motivo |

## 01 · Verificar a conexão

![GET](get.svg) **GET** · HTTP 200

Confirma se a API consegue consultar o PostgreSQL antes de testar as fichas. O retorno saudável é `{"status":"ok","database":"ok"}`. Se o banco estiver indisponível, a API retorna 503.

```text
http://localhost:5173/health
```

## 02 · Listar por página

![GET](get.svg) **GET** · HTTP 200

Busca as dez fichas mais recentes pela numeração. Retorna `items`, `page`, `pageSize`, `total` e `counts`. Os contadores também consideram os resultados fora da página atual.

```text
http://localhost:5173/ideas?page=1&pageSize=10&sort=ideaNumber&dir=desc
```

## 03 · Consultar indicadores

![GET](get.svg) **GET** · HTTP 200

Alimenta o painel sem transferir o texto de todas as fichas. Na demonstração recém-instalada, espere 20 fichas em 2025, 13 aprovadas e 7 reprovadas. A taxa é de 65%.

```text
http://localhost:5173/ideas/summary?year=2025&dateFrom=2025-01-01&dateTo=2025-12-31
```

## 04 · Cadastrar uma ficha

![POST](post.svg) **POST** · HTTP 201

Cria uma ideia pendente e gera o número sequencial e o UUID. A coleção copia o campo `uid` da resposta para `ideaUid`. Para repetir o roteiro, troque o RE de exemplo nas chamadas 04 e 06 ou use outro dia válido.

```text
http://localhost:5173/ideas
```

```json
{
  "authorRe": "009731",
  "improvementArea": "Conferência de caixas na expedição",
  "currentProcess": "A quantidade é conferida em papel.",
  "proposedImprovement": "Ler o código de barras de cada caixa.",
  "expectedBenefit": "Evitar divergências na saída.",
  "ideaDate": "2025-12-15"
}
```

## 05 · Abrir os detalhes

![GET](get.svg) **GET** · HTTP 200

Consulta os seis campos, a situação atual e os eventos em `history`, do mais recente para o mais antigo. Use o UID do cadastro, não o número visível da ficha.

```text
http://localhost:5173/ideas/{{ideaUid}}
```

## 06 · Corrigir o preenchimento

![PUT](put.svg) **PUT** · HTTP 200

Substitui os seis campos de uma ficha pendente ou em análise. O exemplo altera o benefício. O número, o UID e os eventos de decisão são preservados.

```text
http://localhost:5173/ideas/{{ideaUid}}
```

```json
{
  "authorRe": "009731",
  "improvementArea": "Conferência de caixas na expedição",
  "currentProcess": "A quantidade é conferida em papel.",
  "proposedImprovement": "Ler o código de barras de cada caixa.",
  "expectedBenefit": "Reduzir recontagens e erros na expedição.",
  "ideaDate": "2025-12-15"
}
```

## 07 · Iniciar a análise

![PATCH](patch.svg) **PATCH** · HTTP 200

Libera a decisão sobre a proposta. Uma aprovação ou reprovação enviada diretamente para uma pendente retorna 409.

```text
http://localhost:5173/ideas/{{ideaUid}}
```

```json
{
  "status": "in_review"
}
```

## 08 · Aprovar

![PATCH](patch.svg) **PATCH** · HTTP 200

Registra uma decisão favorável e inclui a ficha no ranking de aprovações. Exige uma ideia em análise.

```text
http://localhost:5173/ideas/{{ideaUid}}
```

```json
{
  "status": "approved"
}
```

## 09 · Reabrir após aprovação

![PATCH](patch.svg) **PATCH** · HTTP 200

Devolve a ficha à análise para uma nova avaliação. A aprovação anterior permanece no histórico.

```text
http://localhost:5173/ideas/{{ideaUid}}
```

```json
{
  "status": "in_review"
}
```

## 10 · Reprovar

![PATCH](patch.svg) **PATCH** · HTTP 200

Registra a justificativa da decisão. O motivo precisa ter entre 1 e 500 caracteres. A ficha continua no programa.

```text
http://localhost:5173/ideas/{{ideaUid}}
```

```json
{
  "status": "rejected",
  "reason": "A solução já está prevista na troca do sistema de expedição."
}
```

## 11 · Reabrir após reprovação

![PATCH](patch.svg) **PATCH** · HTTP 200

Permite corrigir a ficha ou verificar uma duplicata mesmo após a decisão. O evento de reprovação conserva o motivo.

```text
http://localhost:5173/ideas/{{ideaUid}}
```

```json
{
  "status": "in_review"
}
```

## 12 · Excluir logicamente

![DELETE](delete.svg) **DELETE** · HTTP 200

Retira uma ficha pendente ou em análise dos indicadores e da lista padrão. Informe o motivo no corpo JSON. O dado permanece disponível para consulta e restauração.

```text
http://localhost:5173/ideas/{{ideaUid}}
```

```json
{
  "reason": "Ficha duplicada na conferência da urna."
}
```

## 13 · Consultar excluídas

![GET](get.svg) **GET** · HTTP 200

Permite localizar uma exclusão por engano. A ficha da etapa 12 deve constar na consulta.

```text
http://localhost:5173/ideas?status=deleted&page=1&pageSize=10
```

## 14 · Restaurar

![PATCH](patch.svg) **PATCH** · HTTP 200

Retorna a ficha excluída como pendente. Se já existir outra ficha do mesmo RE na data, a API solicita confirmação.

```text
http://localhost:5173/ideas/{{ideaUid}}
```

```json
{
  "status": "pending"
}
```

## 15 · Conferir o histórico

![GET](get.svg) **GET** · HTTP 200

Confira o retorno a pendente, os motivos anteriores e o mesmo número da ficha. Após este roteiro completo, a ficha de exemplo terá oito eventos.

```text
http://localhost:5173/ideas/{{ideaUid}}
```

## Combinar filtros

Use a mesma rota de listagem. As datas são inclusivas. O primeiro exemplo procura o RE completo ignorando os zeros à esquerda. O segundo combina duas situações e preserva a contagem das demais.

```text
http://localhost:5173/ideas?authorRe=4000&authorMatch=exact&dateFrom=2025-01-01&dateTo=2025-12-31
```

```text
http://localhost:5173/ideas?status=all&statuses=approved,rejected&page=1&pageSize=25&sort=ideaDate&dir=desc
```

| Parâmetro | Uso |
|---|---|
| `page`, `pageSize` | Página a partir de 1. Tamanho padrão 10, máximo 200. Sem `page`, a resposta é um array completo para clientes anteriores |
| `sort`, `dir` | Com página, use `ideaNumber`, `ideaDate`, `authorRe`, `improvementArea` ou `status`. Direção `asc` ou `desc` |
| `status` | `active` inclui tudo no programa, inclusive reprovadas. `all` inclui excluídas. Valores individuais são `pending`, `in_review`, `approved`, `rejected` e `deleted` |
| `statuses` | Lista separada por vírgula. Exige `status=all` e `page`. Filtra os itens e o total, mantendo os contadores por situação |
| `authorRe`, `authorMatch` | RE por trecho, ou `exact` com RE para igualdade normalizada |
| `ideaNumber`, `ideaDate` | Número da ficha e data exata em AAAA-MM-DD |
| `dateFrom`, `dateTo` | Intervalo da data escrita na ficha |

Em `/ideas/summary`, `year` limita os cartões e as situações. Sem ano, os totais incluem o histórico até hoje. `dateFrom` e `dateTo` delimitam os totais diários e os rankings. Para o ranking geral, informe somente `dateTo`. As séries de 12 semanas e 6 meses usam o calendário atual. A consulta ignora excluídas e datas futuras nos indicadores.

## Duplicidade e erros

Reenvie o cadastro 04 para simular uma duplicata. Em caso de `409` com `code=IDEA_ALREADY_REGISTERED`, confira `existingIdeas`. Somente para cadastrar outra ideia legítima, repita o envio com o cabeçalho `X-Confirm-Existing-Uid` preenchido com `existingUid` da resposta. Essa confirmação vale enquanto a ficha conflitante mais recente for a mesma. A mesma regra se aplica à restauração e à troca de autor ou data na edição.

| HTTP | O que conferir |
|---|---|
| 400 | Dados, UUID, filtros ou JSON inválidos. RE de 1 a 64 dígitos, quatro textos obrigatórios de até 5.000 caracteres cada e data até hoje no fuso de São Paulo |
| 404 | Ficha ou rota inexistente |
| 409 | Duplicidade ou mudança de situação incompatível. Consulte o detalhe antes de tentar novamente |
| 413 | Corpo acima de 128 KiB |
| 415 | Envie o corpo como JSON |
| 500 ou 503 | Confira o serviço, o banco e os logs |
