-- D+Ideias | PostgreSQL 18. Instalação em banco vazio.
-- psql -X -v ON_ERROR_STOP=1 -h localhost -U <usuario> -d <banco> -f database/schema.sql
-- Se ideas já existir, a instalação falha sem sobrescrever a tabela.
-- A validação de texto trata também o espaço não separável (U+00A0).

BEGIN;

-- ---------------------------------------------------------------------
-- ideas: cada linha é uma ficha do programa D+Ideias.
--
-- uid identifica a ficha na API. O banco também gera o número exibido
-- ao operador, sem reutilizá-lo após exclusão lógica ou cancelamento.
-- author_re RE do autor. TEXT (não número) para preservar zeros à esquerda.
--           Sem UNIQUE: o mesmo autor pode registrar várias ideias.
-- idea_date Data em que a FICHA foi preenchida (informada pelo operador).
-- created_at Momento em que a ficha foi digitada no sistema (automático).
-- ---------------------------------------------------------------------
CREATE TABLE ideas (
    uid                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    idea_number          INTEGER GENERATED ALWAYS AS IDENTITY UNIQUE,

    author_re            TEXT NOT NULL
        CONSTRAINT ck_ideas_author_re_digits
        CHECK (author_re ~ '^[0-9]+$'),

    improvement_area     TEXT NOT NULL
        CONSTRAINT ck_ideas_improvement_area_not_blank
        CHECK (replace(improvement_area, chr(160), ' ') ~ '[^[:space:]]'),

    current_process      TEXT NOT NULL
        CONSTRAINT ck_ideas_current_process_not_blank
        CHECK (replace(current_process, chr(160), ' ') ~ '[^[:space:]]'),

    proposed_improvement TEXT NOT NULL
        CONSTRAINT ck_ideas_proposed_improvement_not_blank
        CHECK (replace(proposed_improvement, chr(160), ' ') ~ '[^[:space:]]'),

    expected_benefit     TEXT NOT NULL
        CONSTRAINT ck_ideas_expected_benefit_not_blank
        CHECK (replace(expected_benefit, chr(160), ' ') ~ '[^[:space:]]'),

    idea_date            DATE NOT NULL
        CONSTRAINT ck_ideas_idea_date_finite CHECK (isfinite(idea_date)),

    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ,
    status               TEXT NOT NULL DEFAULT 'active'
        CONSTRAINT ck_ideas_status CHECK (status IN ('active', 'cancelled', 'deleted')),
    status_reason        TEXT
        CONSTRAINT ck_ideas_status_reason CHECK (
            status_reason IS NULL
            OR (
                status <> 'active'
                AND replace(status_reason, chr(160), ' ') ~ '[^[:space:]]'
                AND char_length(status_reason) <= 500
            )
        )
);

-- Índices para filtrar por autor e ordenar por data da ficha.
CREATE INDEX idx_ideas_author_re ON ideas (author_re);
CREATE INDEX idx_ideas_idea_date ON ideas (idea_date DESC);

COMMENT ON TABLE  ideas            IS 'Fichas do programa D+Ideias';
COMMENT ON COLUMN ideas.uid IS 'UID público gerado pelo banco';
COMMENT ON COLUMN ideas.idea_number IS 'Número sequencial da ideia (exibido como "Ideia N")';
COMMENT ON COLUMN ideas.author_re  IS 'RE do autor (texto, apenas dígitos)';
COMMENT ON COLUMN ideas.idea_date  IS 'Data de preenchimento da ficha física';
COMMENT ON COLUMN ideas.created_at IS 'Momento do cadastro no sistema';
COMMENT ON COLUMN ideas.status_reason IS 'Motivo informado ao cancelar ou excluir a ideia (NULL se ativa ou anterior a esta coluna)';

-- A sequência pode ter lacunas após falhas. Continuidade de planilha exige
-- confirmar o último número antes do primeiro cadastro, sem carga fictícia.
COMMIT;
