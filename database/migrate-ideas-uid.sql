-- Apenas para a versão anterior, com id INTEGER IDENTITY.
-- Instalações novas usam somente schema.sql. Não reaplicar o seed.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE ideas RENAME COLUMN id TO idea_number;
ALTER SEQUENCE ideas_id_seq RENAME TO ideas_idea_number_seq;
ALTER TABLE ideas RENAME CONSTRAINT ideas_id_not_null TO ideas_idea_number_not_null;
ALTER TABLE ideas
    ADD COLUMN uid UUID NOT NULL DEFAULT gen_random_uuid(),
    ADD COLUMN updated_at TIMESTAMPTZ,
    ADD COLUMN status TEXT NOT NULL DEFAULT 'active'
        CONSTRAINT ck_ideas_status CHECK (status IN ('active', 'cancelled', 'deleted'));
ALTER TABLE ideas DROP CONSTRAINT ideas_pkey;
ALTER TABLE ideas ADD UNIQUE (idea_number), ADD PRIMARY KEY (uid);
COMMENT ON COLUMN ideas.uid IS 'UID público gerado pelo banco';
COMMIT;
