import type { Request, Response } from "express";
import { createIdea, getIdea, listIdeas, updateIdea, withdrawIdea } from "../services/idea.service.js";
import { parseIdeaInput, parseIdeaUid, parseStatus, validateCancellation } from "../validators/idea.validator.js";

// UID da ficha existente que o operador já viu e decidiu manter (cabeçalho opcional).
function readConfirmation(req: Request): string | undefined {
  const raw = req.get("X-Confirm-Existing-Uid");
  return raw === undefined ? undefined : parseIdeaUid(raw);
}

function respondDuplicate(res: Response, existingUid: string): void {
  res.status(409).json({
    code: "IDEA_ALREADY_REGISTERED",
    message: "Já existe uma ideia deste autor nesta data. Deseja cadastrar outra?",
    existingUid,
  });
}

export async function postIdea(req: Request, res: Response): Promise<void> {
  const input = parseIdeaInput(req.body);
  const result = await createIdea(input, readConfirmation(req));
  if ("existingUid" in result) {
    respondDuplicate(res, result.existingUid);
    return;
  }
  res.status(201).location(`/ideas/${result.idea.uid}`).json(result.idea);
}

export async function getIdeas(req: Request, res: Response): Promise<void> {
  res.json(await listIdeas(parseStatus(req.query.status)));
}

export async function getIdeaDetail(req: Request, res: Response): Promise<void> {
  res.json(await getIdea(parseIdeaUid(req.params.uid)));
}

export async function putIdea(req: Request, res: Response): Promise<void> {
  const uid = parseIdeaUid(req.params.uid);
  const input = parseIdeaInput(req.body);
  const result = await updateIdea(uid, input, readConfirmation(req));
  if ("existingUid" in result) {
    respondDuplicate(res, result.existingUid);
    return;
  }
  res.json(result.idea);
}

export async function cancelIdea(req: Request, res: Response): Promise<void> {
  const uid = parseIdeaUid(req.params.uid);
  validateCancellation(req.body);
  res.json(await withdrawIdea(uid, "cancelled"));
}

export async function deleteIdea(req: Request, res: Response): Promise<void> {
  res.json(await withdrawIdea(parseIdeaUid(req.params.uid), "deleted"));
}
