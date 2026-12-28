-- Versão com UID, idea_number gravado e status_reason. Não executar em instalação nova.
BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE ideas IN ACCESS EXCLUSIVE MODE;
ALTER TABLE ideas DROP CONSTRAINT ck_ideas_status, DROP CONSTRAINT ck_ideas_status_reason;
ALTER TABLE ideas ALTER COLUMN status SET DEFAULT 'pending';
UPDATE ideas SET status = 'pending' WHERE status = 'active';

ALTER TABLE ideas ADD CONSTRAINT ck_ideas_status CHECK (
    status IN ('pending','in_review','approved','rejected','cancelled','deleted')
), ADD CONSTRAINT ck_ideas_status_reason CHECK (
    (status_reason IS NULL AND status <> 'rejected')
    OR (status_reason IS NOT NULL AND status IN ('rejected','cancelled','deleted')
        AND char_length(status_reason) <= 500
        AND replace(status_reason, chr(160), ' ') ~ '[^[:space:]]')
);
COMMENT ON COLUMN ideas.status_reason IS 'Justificativa da decisão atual. Retiradas antigas podem não ter motivo.';

CREATE TABLE idea_status_history (
    uid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    idea_uid UUID NOT NULL REFERENCES ideas(uid),
    previous_status TEXT,
    new_status TEXT NOT NULL,
    reason TEXT,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    initial_snapshot BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX idx_idea_history_date ON idea_status_history (idea_uid, recorded_at DESC);

-- Fotografia do estado conhecido, sem atribuir datas ou decisões retroativas.
INSERT INTO idea_status_history (idea_uid, new_status, reason, initial_snapshot)
SELECT uid, status, status_reason, true FROM ideas;

CREATE FUNCTION record_idea_status() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.status = NEW.status THEN
        RETURN NEW;
    END IF;
    INSERT INTO idea_status_history (idea_uid, previous_status, new_status, reason)
    VALUES (NEW.uid, OLD.status, NEW.status, NEW.status_reason);
    RETURN NEW;
END;
$$;
CREATE TRIGGER log_idea_status AFTER INSERT OR UPDATE OF status ON ideas
FOR EACH ROW EXECUTE FUNCTION record_idea_status();
COMMIT;
