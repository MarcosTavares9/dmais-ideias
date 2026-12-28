import type { Request, Response } from "express";
import { createIdea, getIdea, listIdeas } from "../services/idea.service.js";
import { parseCreateIdeaInput, parseIdeaId } from "../validators/idea.validator.js";

export async function postIdea(req: Request, res: Response): Promise<void> {
  const input = parseCreateIdeaInput(req.body);
  const idea = await createIdea(input);
  res.status(201).location(`/ideas/${idea.id}`).json(idea);
}

export async function getIdeas(_req: Request, res: Response): Promise<void> {
  res.status(200).json(await listIdeas());
}

export async function getIdeaDetail(req: Request, res: Response): Promise<void> {
  const id = parseIdeaId(req.params["id"]);
  res.status(200).json(await getIdea(id));
}
