import { z } from "zod";
import { HttpError, type FieldError } from "../errors/http-error.js";
import { IDEA_STATUSES, type IdeaStatus, type CreateIdeaInput } from "../models/idea.model.js";

const MAX_TEXT_LENGTH = 5000;
const MAX_RE_LENGTH = 64;

// Espaços e caracteres invisíveis sozinhos não preenchem a ficha.
const BLANK_PATTERN = /^[\p{White_Space}\p{Default_Ignorable_Code_Point}]*$/u;

function textField(label: string) {
  return z
    .string({ error: `${label}: informe um texto.` })
    .trim()
    .refine((value) => value.isWellFormed() && !value.includes("\u0000"), {
      error: `${label}: contém caracteres inválidos.`,
    })
    .refine((value) => !BLANK_PATTERN.test(value), {
      error: `${label}: não pode ficar vazio.`,
    })
    .refine((value) => [...value].length <= MAX_TEXT_LENGTH, {
      error: `${label}: deve ter no máximo ${MAX_TEXT_LENGTH} caracteres.`,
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
    ideaDate: ideaDateField,
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "A requisição contém campos não permitidos."
        : "O corpo da requisição deve ser um objeto JSON.",
  },
);

export function parseIdeaInput(body: unknown): CreateIdeaInput {
  const result = ideaInputSchema.safeParse(body);
  if (result.success) {
    return result.data;
  }

  const fieldErrors: FieldError[] = result.error.issues.map((issue) => ({
    field: typeof issue.path[0] === "string" ? issue.path[0] : "body",
    message: issue.message,
  }));
  throw new HttpError(400, "Dados inválidos. Corrija os campos indicados.", fieldErrors);
}

export function parseIdeaUid(raw: unknown): string {
  const result = z.uuidv4().safeParse(raw);
  if (!result.success) throw new HttpError(400, "UID da ideia inválido.");
  return result.data.toLowerCase();
}

export function parseStatus(raw: unknown): IdeaStatus {
  const result = z.enum(IDEA_STATUSES).default("active").safeParse(raw);
  if (!result.success) throw new HttpError(400, "Status inválido. Use active, cancelled ou deleted.");
  return result.data;
}

export function validateCancellation(body: unknown): void {
  const result = z.strictObject({ status: z.literal("cancelled") }).safeParse(body);
  if (!result.success) throw new HttpError(400, "Para cancelar, envie apenas o status cancelled.");
}
