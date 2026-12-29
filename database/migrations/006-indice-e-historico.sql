-- Somente bases com a migração 005. Em instalação nova use schema.sql.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE INDEX idx_ideas_author_date ON ideas
    ((coalesce(nullif(ltrim(author_re, '0'), ''), '0')), idea_date)
    WHERE status <> 'deleted';
DROP INDEX IF EXISTS idx_ideas_author_re;
ALTER TABLE idea_status_history ADD CONSTRAINT ck_history_previous CHECK (previous_status IN ('pending','in_review','approved','rejected','deleted','cancelled')),
    ADD CONSTRAINT ck_history_new CHECK (new_status IN ('pending','in_review','approved','rejected','deleted','cancelled'));
COMMIT;
