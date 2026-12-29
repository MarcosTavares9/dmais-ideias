-- Ambiente local de demonstração. O PostgreSQL só é acessível na rede do Compose.
CREATE ROLE ideias LOGIN PASSWORD 'demo_local';
GRANT CREATE ON SCHEMA public TO ideias;
SET ROLE ideias;
\i /sql/schema.sql
\i /sql/seed-demo-2025.sql
\i /sql/seed-demo-2026-jan-jul.sql
\i /sql/seed-demo.sql
