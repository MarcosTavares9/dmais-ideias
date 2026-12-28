-- D+Ideias | Migração 001: motivo do cancelamento e da exclusão.
-- Para bancos criados ANTES desta mudança (quem instala do zero com schema.sql já tem a coluna).
--   psql -X -v ON_ERROR_STOP=1 -h localhost -U <usuario> -d <banco> -f database/migrations/001-motivo-cancelamento-exclusao.sql
-- Só adiciona uma coluna (não apaga nem altera dados). Pode rodar de novo sem erro.
-- Ideias já canceladas ou excluídas ficam com o motivo vazio (NULL): a tela mostra "Sem motivo registrado".

BEGIN;

ALTER TABLE ideas ADD COLUMN IF NOT EXISTS status_reason TEXT;

-- Ideia ativa não guarda motivo; quando houver motivo, ele não pode ser só espaços e tem até 500 caracteres.
ALTER TABLE ideas DROP CONSTRAINT IF EXISTS ck_ideas_status_reason;
ALTER TABLE ideas ADD CONSTRAINT ck_ideas_status_reason CHECK (
    status_reason IS NULL
    OR (
        status <> 'active'
        AND replace(status_reason, chr(160), ' ') ~ '[^[:space:]]'
        AND char_length(status_reason) <= 500
    )
);

COMMENT ON COLUMN ideas.status_reason IS 'Motivo informado ao cancelar ou excluir a ideia (NULL se ativa ou anterior a esta coluna)';

COMMIT;
