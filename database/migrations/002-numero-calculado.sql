-- D+Ideias | Migração 002: o número da ideia deixa de ser coluna e passa a ser calculado.
-- Para bancos criados ANTES desta mudança (instalações novas já vêm assim no schema.sql).
--   psql -X -v ON_ERROR_STOP=1 -h localhost -U <usuario> -d <banco> -f database/migrations/002-numero-calculado.sql
-- ATENÇÃO: remove a coluna ideas.idea_number. Antes de remover, confere que o número calculado
-- é IGUAL ao número gravado em todas as fichas; se algum divergir, a migração é desfeita inteira.

BEGIN;

-- 1) Fichas gravadas na mesma instrução (cargas de teste) têm o mesmo created_at. Para o número
--    calculado seguir o número atual, desempata em microssegundos pelo próprio número.
UPDATE ideas
   SET created_at = created_at + ((idea_number % 1000000) * interval '1 microsecond')
 WHERE created_at IN (SELECT created_at FROM ideas GROUP BY created_at HAVING count(*) > 1);

-- 2) A view que calcula o número.
CREATE VIEW ideas_numbered AS
SELECT row_number() OVER (ORDER BY created_at, uid)::integer AS idea_number,
       uid, author_re, improvement_area, current_process, proposed_improvement,
       expected_benefit, idea_date, created_at, updated_at, status, status_reason
FROM ideas;
COMMENT ON VIEW ideas_numbered IS 'Fichas com idea_number calculado pela ordem de cadastro (created_at, uid)';

-- 3) Conferência: nenhum número pode mudar.
DO $$
DECLARE diferentes integer;
BEGIN
    SELECT count(*) INTO diferentes
      FROM ideas i JOIN ideas_numbered n ON n.uid = i.uid
     WHERE i.idea_number <> n.idea_number;
    IF diferentes > 0 THEN
        RAISE EXCEPTION 'Migração desfeita: % ficha(s) teriam o número alterado.', diferentes;
    END IF;
END $$;

-- 4) Remove a coluna (e a identidade/sequência dela) e ajusta o created_at.
ALTER TABLE ideas DROP COLUMN idea_number;
ALTER TABLE ideas ALTER COLUMN created_at SET DEFAULT clock_timestamp();
CREATE INDEX IF NOT EXISTS idx_ideas_created_at ON ideas (created_at, uid);
COMMENT ON COLUMN ideas.created_at IS 'Momento do cadastro no sistema (define o número da ideia)';

COMMIT;
