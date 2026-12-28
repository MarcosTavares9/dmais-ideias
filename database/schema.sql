-- D+Ideias | PostgreSQL 18. Instalação em banco vazio.
-- psql -X -v ON_ERROR_STOP=1 -h localhost -U <usuario> -d <banco> -f database/schema.sql
-- Se ideas já existir, a instalação falha sem sobrescrever a tabela.
-- A validação de texto trata também o espaço não separável (U+00A0).

BEGIN;

-- ---------------------------------------------------------------------
-- ideas: cada linha é uma ficha do programa D+Ideias.
--
-- id        Número identificador único e sequencial ("Ideia N").
--           GENERATED ALWAYS: só o banco atribui o valor; a aplicação nunca
--           informa o id (evita duplicidade em cadastros simultâneos).
-- author_re RE do autor. TEXT (não número) para preservar zeros à esquerda.
--           Sem UNIQUE: o mesmo autor pode registrar várias ideias.
-- idea_date Data em que a FICHA foi preenchida (informada pelo operador).
-- created_at Momento em que a ficha foi digitada no sistema (automático).
-- ---------------------------------------------------------------------
CREATE TABLE ideas (
    id                   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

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

    created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índices para filtrar por autor e ordenar por data da ficha.
CREATE INDEX idx_ideas_author_re ON ideas (author_re);
CREATE INDEX idx_ideas_idea_date ON ideas (idea_date DESC);

COMMENT ON TABLE  ideas            IS 'Fichas do programa D+Ideias';
COMMENT ON COLUMN ideas.id         IS 'Número sequencial da ideia (exibido como "Ideia N")';
COMMENT ON COLUMN ideas.author_re  IS 'RE do autor (texto, apenas dígitos)';
COMMENT ON COLUMN ideas.idea_date  IS 'Data de preenchimento da ficha física';
COMMENT ON COLUMN ideas.created_at IS 'Momento do cadastro no sistema';

-- A sequência pode ter lacunas após falhas. Continuidade de planilha exige
-- confirmar o último número antes do primeiro cadastro, sem carga fictícia.
COMMIT;
