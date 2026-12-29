import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./database/pool.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

const server = createApp().listen(env.PORT, env.HOST, (error) => {
  if (error) {
    const addressInUse = "code" in error && error.code === "EADDRINUSE";
    console.error(
      addressInUse
        ? `A porta ${env.PORT} já está em uso. Altere PORT ou libere a porta.`
        : `Não foi possível iniciar a API na porta ${env.PORT}.`,
    );
    process.exit(1);
  }

  console.log(`API em execução em ${env.HOST}:${env.PORT}.`);
});

// Timeouts do servidor HTTP
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.keepAliveTimeout = 5_000;

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} recebido. Encerrando...`);

  // Garante o encerramento mesmo se algo travar.
  const forceExit = setTimeout(() => {
    console.error("Tempo de encerramento excedido. Forçando saída.");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  try {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeIdleConnections();
    });
    await pool.end();
    console.log("Encerrado com sucesso.");
    process.exit(0);
  } catch {
    console.error("Erro durante o encerramento.");
    process.exit(1);
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
