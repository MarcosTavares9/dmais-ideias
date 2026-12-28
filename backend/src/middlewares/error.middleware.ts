import type { NextFunction, Request, Response } from "express";
import { JSON_BODY_LIMIT_KIB } from "../config/http.js";
import { HttpError } from "../errors/http-error.js";

// Rejeita corpo que não seja application/json antes do parser.
export function requireJsonContentType(req: Request, _res: Response, next: NextFunction): void {
  if (!req.is("application/json")) {
    next(new HttpError(415, "Tipo de conteúdo não suportado. Envie application/json."));
    return;
  }
  next();
}

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new HttpError(404, "Recurso não encontrado."));
}

function bodyParserError(error: unknown): HttpError | null {
  if (typeof error !== "object" || error === null || !("type" in error)) {
    return null;
  }
  switch (error.type) {
    case "entity.parse.failed":
      return new HttpError(400, "JSON inválido.");
    case "entity.too.large":
      return new HttpError(413, `Corpo da requisição maior que o limite de ${JSON_BODY_LIMIT_KIB} KiB.`);
    case "charset.unsupported":
    case "encoding.unsupported":
      return new HttpError(415, "Codificação do conteúdo não suportada.");
    case "request.aborted":
    case "request.size.invalid":
      return new HttpError(400, "Requisição inválida.");
    default:
      return null;
  }
}

export function errorHandler(error: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  // O roteador pode falhar ao decodificar o ID antes de chamar o controlador.
  if (error instanceof URIError && "status" in error && error.status === 400) {
    res.status(400).json({ message: "Endereço da requisição inválido." });
    return;
  }

  const httpError = error instanceof HttpError ? error : bodyParserError(error);
  if (httpError) {
    res.status(httpError.status).json({
      message: httpError.message,
      ...(httpError.fieldErrors ? { errors: httpError.fieldErrors } : {}),
    });
    return;
  }

  // Registra só nome e código; a mensagem pode conter detalhes internos.
  const err = error as NodeJS.ErrnoException;
  console.error(`Erro não tratado (${err?.name ?? "desconhecido"}, código: ${err?.code ?? "desconhecido"}).`);
  res.status(500).json({ message: "Erro interno. Tente novamente mais tarde." });
}
