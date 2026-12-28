-- D+Ideias | Migração 003: o número da ideia volta a ser uma coluna (ideas.idea_number).
-- Para bancos que passaram pela migração 002 (número calculado por view). Instalações novas
-- já vêm com a coluna no schema.sql.
--   psql -X -v ON_ERROR_STOP=1 -h localhost -U <usuario> -d <banco> -f database/migrations/003-numero-gravado.sql
-- Os números atuais (calculados pela view) são gravados como estão: nenhum muda.
-- Depois disso os novos números vêm de uma identidade (sem duplicar), a partir do maior + 1.

BEGIN;

ALTER TABLE ideas ADD COLUMN idea_number INTEGER;

UPDATE ideas
   SET idea_number = n.idea_number
  FROM ideas_numbered n
 WHERE n.uid = ideas.uid;

DO $$
DECLARE proximo integer;
BEGIN
    SELECT coalesce(max(idea_number), 0) + 1 INTO proximo FROM ideas;
    ALTER TABLE ideas ALTER COLUMN idea_number SET NOT NULL;
    EXECUTE format('ALTER TABLE ideas ALTER COLUMN idea_number ADD GENERATED ALWAYS AS IDENTITY (START WITH %s)', proximo);
END $$;

ALTER TABLE ideas ADD CONSTRAINT ideas_idea_number_key UNIQUE (idea_number);
COMMENT ON COLUMN ideas.idea_number IS 'Número sequencial da ideia (exibido como "Ideia N")';

DROP VIEW ideas_numbered;
ALTER TABLE ideas ALTER COLUMN created_at SET DEFAULT now();
DROP INDEX IF EXISTS idx_ideas_created_at;
COMMENT ON COLUMN ideas.created_at IS 'Momento do cadastro no sistema';

COMMIT;
