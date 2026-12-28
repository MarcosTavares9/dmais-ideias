import { HttpError } from "../errors/http-error.js";
import type { CreateIdeaInput, Idea, IdeaStatus } from "../models/idea.model.js";
import { findAllIdeas, findIdeaByUid, insertIdea, replaceIdea, retireIdea } from "../repositories/idea.repository.js";

export function createIdea(input: CreateIdeaInput, confirmExistingUid?: string) {
  return insertIdea(input, confirmExistingUid);
}

export function listIdeas(status: IdeaStatus): Promise<Idea[]> {
  return findAllIdeas(status);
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
): Promise<{ idea: Idea } | { existingUid: string }> {
  const result = await replaceIdea(uid, input, confirmExistingUid);
  switch (result.outcome) {
    case "updated":
      return { idea: result.idea };
    case "duplicate":
      return { existingUid: result.existingUid };
    case "missing":
      throw new HttpError(404, "Ideia não encontrada.");
    case "inactive":
      throw new HttpError(409, "Somente ideias ativas podem ser editadas.");
  }
}

export async function withdrawIdea(uid: string, status: "deleted" | "cancelled"): Promise<Idea> {
  const updated = await retireIdea(uid, status);
  if (updated) return updated;
  const current = await getIdea(uid);
  if (current.status === status) return current;
  throw new HttpError(409, "A ideia já foi retirada por outro motivo.");
}
