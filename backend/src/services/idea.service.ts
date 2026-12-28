import { HttpError } from "../errors/http-error.js";
import type { CreateIdeaInput, Idea, IdeaFilters } from "../models/idea.model.js";
import {
  findAllIdeas,
  findIdeaByUid,
  getSummary,
  insertIdea,
  replaceIdea,
  restoreIdea,
  retireIdea,
  type IdeaSummary,
} from "../repositories/idea.repository.js";

export function createIdea(input: CreateIdeaInput, confirmExistingUid?: string) {
  return insertIdea(input, confirmExistingUid);
}

export function listIdeas(filters: IdeaFilters): Promise<Idea[]> {
  return findAllIdeas(filters);
}

export async function getIdea(uid: string): Promise<Idea> {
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
      throw new HttpError(409, "Somente ideias ativas podem ser editadas.");
  }
}

export async function withdrawIdea(uid: string, status: "deleted" | "cancelled", reason: string): Promise<Idea> {
  const updated = await retireIdea(uid, status, reason);
  if (updated) return updated;
  const current = await getIdea(uid);
  if (current.status === status) return current;
  throw new HttpError(409, "A ideia já foi retirada por outro motivo.");
}

export async function reactivateIdea(
  uid: string,
  confirmExistingUid?: string,
): Promise<{ idea: Idea } | { existing: Idea[] }> {
  const result = await restoreIdea(uid, confirmExistingUid);
  switch (result.outcome) {
    case "restored":
      return { idea: result.idea };
    case "duplicate":
      return { existing: result.existing };
    case "missing":
      throw new HttpError(404, "Ideia não encontrada.");
  }
}

export function ideaSummary(): Promise<IdeaSummary> {
  return getSummary();
}
