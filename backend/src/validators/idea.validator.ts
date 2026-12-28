import { todayIso } from "../config/calendar.js";
import { z } from "zod";
import { HttpError, type FieldError } from "../errors/http-error.js";
import { IDEA_STATUSES, type CreateIdeaInput, type IdeaFilters } from "../models/idea.model.js";

const MAX_TEXT_LENGTH = 5000;
const MAX_RE_LENGTH = 64;

// Espaços e caracteres invisíveis sozinhos não preenchem a ficha.
const BLANK_PATTERN = /^[\p{White_Space}\p{Default_Ignorable_Code_Point}]*$/u;

function textField(label: string, maxLength = MAX_TEXT_LENGTH) {
  return z
    .string({ error: `${label}: informe um texto.` })
    .trim()
    .refine((value) => value.isWellFormed() && !value.includes("\u0000"), {
      error: `${label}: contém caracteres inválidos.`,
    })
    .refine((value) => !BLANK_PATTERN.test(value), {
      error: `${label}: não pode ficar vazio.`,
    })
    .refine((value) => [...value].length <= maxLength, {
      error: `${label}: deve ter no máximo ${maxLength} caracteres.`,
    });
}

const authorReField = z
  .string({ error: "RE: informe um texto com apenas dígitos." })
  .trim()
  .regex(/^[0-9]+$/, "RE: informe apenas dígitos.")
  .max(MAX_RE_LENGTH, `RE: informe até ${MAX_RE_LENGTH} dígitos.`);

const dateError = "Data: informe uma data real no formato AAAA-MM-DD (anos de 0001 a 9999).";
const ideaDateField = z
  .string({ error: dateError })
  .trim()
  .pipe(z.iso.date({ error: dateError }))
  .refine((date) => !date.startsWith("0000-"), { error: dateError });

const ideaInputSchema = z.strictObject(
  {
    authorRe: authorReField,
    improvementArea: textField("O que pode ser melhorado"),
    currentProcess: textField("Como é feito hoje"),
    proposedImprovement: textField("Como pode ser melhorado"),
    expectedBenefit: textField("Qual é o benefício"),
    ideaDate: ideaDateField.refine((date) => date <= todayIso(), {
      error: "A data da ficha não pode ser futura.",
    }),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "A requisição contém campos não permitidos."
        : "O corpo da requisição deve ser um objeto JSON.",
  },
);

function invalidData(error: z.ZodError): HttpError {
  const fieldErrors: FieldError[] = error.issues.map((issue) => ({
    field: typeof issue.path[0] === "string" ? issue.path[0] : "body",
    message: issue.message,
  }));
  return new HttpError(400, "Dados inválidos. Corrija os campos indicados.", fieldErrors);
}

export function parseIdeaInput(body: unknown): CreateIdeaInput {
  const result = ideaInputSchema.safeParse(body);
  if (result.success) {
    return result.data;
  }
  throw invalidData(result.error);
}

export function parseIdeaUid(raw: unknown): string {
  const result = z.uuidv4().safeParse(raw);
  if (!result.success) throw new HttpError(400, "UID da ideia inválido.");
  return result.data.toLowerCase();
}

const listFiltersSchema = z.strictObject(
  {
    status: z.enum(IDEA_STATUSES, { error: "Status inválido. Use active, cancelled ou deleted." }).default("active"),
    authorRe: authorReField.optional(),
    authorMatch: z.literal("exact", { error: "Use exact para buscar o RE completo." }).optional(),
    ideaDate: ideaDateField.optional(),
    dateFrom: ideaDateField.optional(),
    dateTo: ideaDateField.optional(),
    ideaNumber: z
      .string({ error: "Número da ideia: informe apenas dígitos." })
      .trim()
      .regex(/^[0-9]{1,9}$/, "Número da ideia: informe de 1 a 9 dígitos.")
      .transform(Number)
      .refine((value) => value >= 1, "Número da ideia: deve ser maior que zero.")
      .optional(),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "Filtro desconhecido. Use status, authorRe, authorMatch, ideaDate, dateFrom, dateTo ou ideaNumber."
        : "Filtros inválidos.",
  },
);

// Lê os filtros da query string. Parâmetros vazios (?authorRe=) são ignorados,
// para o front poder enviar o formulário de busca sem limpar campo por campo.
export function parseIdeaFilters(rawQuery: unknown): IdeaFilters {
  const entries =
    typeof rawQuery === "object" && rawQuery !== null
      ? Object.entries(rawQuery).filter(([, value]) => value !== "")
      : [];
  const result = listFiltersSchema.safeParse(Object.fromEntries(entries));
  if (!result.success) throw invalidData(result.error);

  const filters = result.data;
  if (filters.authorMatch && !filters.authorRe) {
    throw new HttpError(400, "Dados inválidos. Corrija os campos indicados.", [
      { field: "authorRe", message: "Informe o RE para a busca exata." },
    ]);
  }
  if (filters.dateFrom !== undefined && filters.dateTo !== undefined && filters.dateFrom > filters.dateTo) {
    throw new HttpError(400, "Dados inválidos. Corrija os campos indicados.", [
      { field: "dateFrom", message: "A data inicial não pode ser maior que a data final." },
    ]);
  }
  return filters;
}

// PATCH: "cancelled" registra a desistência e "active" restaura uma ideia retirada.
const MAX_REASON_LENGTH = 500;
const reasonField = textField("Motivo", MAX_REASON_LENGTH);

export type StatusChange = { status: "cancelled"; reason: string } | { status: "active" };

// PATCH: cancelar exige o motivo; reativar não aceita motivo.
export function parseStatusChange(body: unknown): StatusChange {
  const result = z
    .discriminatedUnion("status", [
      z.strictObject({ status: z.literal("cancelled"), reason: reasonField }),
      z.strictObject({ status: z.literal("active") }),
    ])
    .safeParse(body);
  if (result.success) return result.data;
  const reasonIssue = result.error.issues.find((issue) => issue.path[0] === "reason");
  if (reasonIssue || (typeof body === "object" && body !== null && (body as { status?: unknown }).status === "cancelled")) {
    throw invalidData(result.error);
  }
  throw new HttpError(400, "Envie o status: cancelled (com o motivo) ou active.");
}

// DELETE: o motivo da exclusão vai no corpo, como {"reason": "..."}.
export function parseDeletion(body: unknown): string {
  const result = z.strictObject({ reason: reasonField }).safeParse(body ?? {});
  if (!result.success) throw invalidData(result.error);
  return result.data.reason;
}
