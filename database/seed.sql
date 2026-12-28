-- Carga opcional de demonstração. Executar uma vez após o schema em banco vazio.
-- psql -X -v ON_ERROR_STOP=1 -h localhost -U <usuario> -d <banco> -f database/seed.sql
-- A trava impede duas cargas simultâneas. Com fichas existentes, insere zero linhas.
BEGIN;
LOCK TABLE ideas IN SHARE ROW EXCLUSIVE MODE;

INSERT INTO ideas
    (author_re, improvement_area, current_process, proposed_improvement, expected_benefit, idea_date)
SELECT * FROM (VALUES
    ('000542',
     'Controle de ferramentas',
     'O controle é realizado em papel.',
     'Criar um controle digital.',
     'Reduzir perdas e retrabalho.',
     DATE '2026-12-10'),
    ('000521',
     'Conferência de peças no recebimento',
     'O conferente compara a nota fiscal com as peças, item por item, em papel.',
     'Usar leitor de código de barras ligado a uma planilha de conferência.',
     'Menor tempo de conferência e menos erros de digitação.',
     DATE '2026-12-08'),
    ('000342',
     'Descarte de embalagens na linha de montagem',
     'As embalagens vão para um único container, misturadas.',
     'Separar em containers identificados por tipo de material.',
     'Menor custo de descarte e mais material reciclado.',
     DATE '2026-12-05'),
    ('000542',
     'Reposição de materiais na montagem',
     'A equipe solicita peças quando a caixa já está vazia.',
     'Marcar o nível mínimo na caixa e avisar o almoxarifado ao atingi-lo.',
     'Evitar paradas por falta de peças.',
     DATE '2026-12-10')
) AS samples (author_re, improvement_area, current_process, proposed_improvement, expected_benefit, idea_date)
WHERE NOT EXISTS (SELECT 1 FROM ideas);

COMMIT;
