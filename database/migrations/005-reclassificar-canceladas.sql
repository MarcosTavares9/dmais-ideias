-- Para bases com a migração 004. O gatilho existente registra cada reclassificação.
BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE ideas IN ACCESS EXCLUSIVE MODE;

UPDATE ideas
   SET status = 'rejected',
       status_reason = COALESCE(status_reason, 'Reclassificada de cancelada, sem motivo registrado.'),
       updated_at = now()
 WHERE status = 'cancelled';

ALTER TABLE ideas DROP CONSTRAINT ck_ideas_status, DROP CONSTRAINT ck_ideas_status_reason;
ALTER TABLE ideas ADD CONSTRAINT ck_ideas_status CHECK (
    status IN ('pending','in_review','approved','rejected','deleted')
), ADD CONSTRAINT ck_ideas_status_reason CHECK (
    (status_reason IS NULL AND status <> 'rejected')
    OR (status_reason IS NOT NULL AND status IN ('rejected','deleted')
        AND char_length(status_reason) <= 500
        AND replace(status_reason, chr(160), ' ') ~ '[^[:space:]]')
);
COMMENT ON COLUMN ideas.status_reason IS 'Justificativa da decisão atual. Exclusões antigas podem não ter motivo.';

COMMIT;
