import type { SummaryQuery } from "../validators/idea.validator.js";
import { HttpError } from "../errors/http-error.js";
import type { CreateIdeaInput, Idea, IdeaFilters, IdeaStatus } from "../models/idea.model.js";
import {
  findAllIdeas,
  findIdeaByUid,
  getSummary,
  insertIdea,
  replaceIdea,
  restoreIdea,
  transitionIdea,
  type IdeaSummary,
} from "../repositories/idea.repository.js";

export function createIdea(input: CreateIdeaInput, confirmExistingUid?: string) {
  return insertIdea(input, confirmExistingUid);
}

export function listIdeas(filters: IdeaFilters) {
  return findAllIdeas(filters);
}

export async function getIdea(uid: string) {
  const idea = await findIdeaByUid(uid);
  if (!idea) throw new HttpError(404, "Ideia não encontrada.");
  return idea;
}

export async function updateIdea(
  uid: string,
  input: CreateIdeaInput,
  confirmExistingUid?: string,
): Promise<{ idea: Idea } | { existing: Idea[] }> {
  const result = await replaceIdea(uid, input, confirmExistingUid);
  switch (result.outcome) {
    case "updated":
      return { idea: result.idea };
    case "duplicate":
      return { existing: result.existing };
    case "missing":
      throw new HttpError(404, "Ideia não encontrada.");
    case "inactive":
      throw new HttpError(409, "Somente ideias pendentes ou em análise podem ser editadas.");
  }
}

const allowedFrom: Record<Exclude<IdeaStatus, "pending">, IdeaStatus[]> = {
  in_review: ["pending", "approved", "rejected"],
  approved: ["in_review"],
  rejected: ["in_review"],
  deleted: ["pending", "in_review"],
};

export async function evaluateIdea(uid: string, status: keyof typeof allowedFrom, reason: string | null) {
  const updated = await transitionIdea(uid, status, reason, allowedFrom[status]);
  if (updated) return updated;
  const current = await getIdea(uid);
  if (current.status === status && current.statusReason === reason) return current;
  throw new HttpError(409, "A situação atual não permite essa ação. Atualize a ficha.");
}

export async function reactivateIdea(
  uid: string,
  confirmExistingUid?: string,
): Promise<{ idea: Idea } | { existing: Idea[] }> {
  const result = await restoreIdea(uid, confirmExistingUid);
  switch (result.outcome) {
    case "invalid":
      throw new HttpError(409, "Só é possível restaurar fichas excluídas.");
    case "restored":
      return { idea: result.idea };
    case "duplicate":
      return { existing: result.existing };
    case "missing":
      throw new HttpError(404, "Ideia não encontrada.");
  }
}

export function ideaSummary(query: SummaryQuery): Promise<IdeaSummary> {
  return getSummary(query);
}
