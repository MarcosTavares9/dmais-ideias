import "dotenv/config";
import { z } from "zod";

function integerSetting(min: number, max: number, fallback: number) {
  return z
    .string()
    .regex(/^[0-9]+$/, "use apenas dígitos de 0 a 9, sem espaços")
    .transform(Number)
    .refine((value) => value >= min && value <= max, `deve estar entre ${min} e ${max}`)
    .default(fallback);
}

const timeoutSetting = integerSetting(100, 2_147_483_647, 5000);

const envSchema = z.object({
  PORT: integerSetting(1, 65535, 3000),
  // Sem autenticação, a API escuta só na própria máquina por padrão.
  HOST: z.string().trim().min(1).default("127.0.0.1"),
  DATABASE_URL: z.string({ error: "é obrigatória" }).refine((value) => {
    const url = URL.parse(value);
    return (
      url !== null &&
      (url.protocol === "postgresql:" || url.protocol === "postgres:") &&
      url.hostname.length > 0 &&
      url.pathname.length > 1
    );
  }, "use uma URL PostgreSQL com host e nome do banco"),
  DB_POOL_MAX: integerSetting(1, 100, 10),
  DB_CONNECTION_TIMEOUT_MS: timeoutSetting,
  DB_QUERY_TIMEOUT_MS: timeoutSetting,
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    // Mostra apenas o nome da variável e o motivo; nunca o valor recebido.
    console.error("Configuração de ambiente inválida:");
    for (const issue of result.error.issues) {
      console.error(`- ${issue.path.join(".")}: ${issue.message}`);
    }
    console.error("Confira o arquivo .env (use .env.example como modelo).");
    process.exit(1);
  }

  return result.data;
}

export const env = loadEnv();
