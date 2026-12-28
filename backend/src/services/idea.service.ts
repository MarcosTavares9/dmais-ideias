import { HttpError } from "../errors/http-error.js";
import type { CreateIdeaInput, Idea } from "../models/idea.model.js";
import { findAllIdeas, findIdeaById, insertIdea } from "../repositories/idea.repository.js";

export function createIdea(input: CreateIdeaInput): Promise<Idea> {
  return insertIdea(input);
}

export function listIdeas(): Promise<Idea[]> {
  return findAllIdeas();
}

export async function getIdea(id: number): Promise<Idea> {
  const idea = await findIdeaById(id);
  if (!idea) {
    throw new HttpError(404, "Ideia não encontrada.");
  }
  return idea;
}
