import type { Request, Response } from "express";
import { checkHealth } from "../services/health.service.js";

export async function getHealth(_req: Request, res: Response): Promise<void> {
  const { healthy } = await checkHealth();

  if (healthy) {
    res.status(200).json({ status: "ok", database: "ok" });
    return;
  }

  res.status(503).json({
    status: "indisponivel",
    database: "indisponivel",
    message: "Serviço temporariamente indisponível.",
  });
}
