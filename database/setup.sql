-- Instalação manual em uma instância nova pelo psql. Execute com um administrador.
-- O script para se o usuário ou o banco já existir. Não remove dados.
\set ON_ERROR_STOP on
CREATE ROLE ideias LOGIN;
\password ideias
CREATE DATABASE ideias_db OWNER ideias;
\connect ideias_db
SET ROLE ideias;
\ir schema.sql
\ir seed-demo-2025.sql
\ir seed-demo-2026-jan-jul.sql
\ir seed-demo.sql
SELECT count(*) AS fichas FROM ideas;
