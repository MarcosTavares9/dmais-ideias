import { BUSINESS_TIME_ZONE } from "../config/calendar.js";
import pg from "pg";
import { env } from "../config/env.js";

// DATE (OID 1082) volta como texto "YYYY-MM-DD", sem conversão para Date,
// evitando deslocamento de um dia por fuso horário.
pg.types.setTypeParser(pg.types.builtins.DATE, (value: string) => value);

export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  options: `-c DateStyle=ISO,YMD -c TimeZone=${BUSINESS_TIME_ZONE}`,
  max: env.DB_POOL_MAX,
  connectionTimeoutMillis: env.DB_CONNECTION_TIMEOUT_MS,
  query_timeout: env.DB_QUERY_TIMEOUT_MS,
  statement_timeout: env.DB_QUERY_TIMEOUT_MS,
  idleTimeoutMillis: 30_000,
});

// Erros em conexões ociosas não devem derrubar o processo.
// Registramos só o código, sem a mensagem (que poderia conter detalhes internos).
pool.on("error", (error: NodeJS.ErrnoException) => {
  console.error(`Erro em conexão ociosa do banco (código: ${error.code ?? "desconhecido"}).`);
});
