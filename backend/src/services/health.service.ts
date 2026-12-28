import { pingDatabase } from "../repositories/health.repository.js";

export interface HealthResult {
  healthy: boolean;
}

export async function checkHealth(): Promise<HealthResult> {
  try {
    await pingDatabase();
    return { healthy: true };
  } catch (error) {
    // Registra só nome e código; a mensagem pode conter detalhes internos.
    const name = error instanceof Error ? error.name : "desconhecido";
    const code = error instanceof Error && "code" in error && typeof error.code === "string"
      ? error.code
      : "desconhecido";
    console.error(`Falha na verificação do banco (${name}, código: ${code}).`);
    return { healthy: false };
  }
}
