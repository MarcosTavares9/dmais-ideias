import type { Request, Response } from "express";
import type { Idea } from "../models/idea.model.js";
import {
  createIdea,
  getIdea,
  ideaSummary,
  listIdeas,
  reactivateIdea,
  updateIdea,
  withdrawIdea,
} from "../services/idea.service.js";
import { parseDeletion, parseIdeaFilters, parseIdeaInput, parseIdeaUid, parseStatusChange } from "../validators/idea.validator.js";

// UID da ficha existente que o operador já viu e decidiu manter (cabeçalho opcional).
function readConfirmation(req: Request): string | undefined {
  const raw = req.get("X-Confirm-Existing-Uid");
  return raw === undefined ? undefined : parseIdeaUid(raw);
}

// existing vem da mais recente para a mais antiga. existingUid é o valor que deve
// ir em X-Confirm-Existing-Uid; existingIdeas permite mostrar todas à pessoa.
function respondDuplicate(res: Response, existing: Idea[]): void {
  const message =
    existing.length === 1
      ? "Já existe uma ideia deste autor nesta data. Deseja cadastrar outra?"
      : `Já existem ${existing.length} ideias deste autor nesta data. Deseja cadastrar outra?`;
  res.status(409).json({
    code: "IDEA_ALREADY_REGISTERED",
    message,
    existingUid: existing[0]?.uid,
    existingIdeas: existing,
  });
}

export async function postIdea(req: Request, res: Response): Promise<void> {
  const input = parseIdeaInput(req.body);
  const result = await createIdea(input, readConfirmation(req));
  if ("existing" in result) {
    respondDuplicate(res, result.existing);
    return;
  }
  res.status(201).location(`/ideas/${result.idea.uid}`).json(result.idea);
}

export async function getIdeas(req: Request, res: Response): Promise<void> {
  res.json(await listIdeas(parseIdeaFilters(req.query)));
}

export async function getIdeaDetail(req: Request, res: Response): Promise<void> {
  res.json(await getIdea(parseIdeaUid(req.params.uid)));
}

export async function putIdea(req: Request, res: Response): Promise<void> {
  const uid = parseIdeaUid(req.params.uid);
  const input = parseIdeaInput(req.body);
  const result = await updateIdea(uid, input, readConfirmation(req));
  if ("existing" in result) {
    respondDuplicate(res, result.existing);
    return;
  }
  res.json(result.idea);
}

export async function changeIdeaStatus(req: Request, res: Response): Promise<void> {
  const uid = parseIdeaUid(req.params.uid);
  const change = parseStatusChange(req.body);
  if (change.status === "cancelled") {
    res.json(await withdrawIdea(uid, "cancelled", change.reason));
    return;
  }
  const result = await reactivateIdea(uid, readConfirmation(req));
  if ("existing" in result) {
    respondDuplicate(res, result.existing);
    return;
  }
  res.json(result.idea);
}

export async function getIdeaSummary(_req: Request, res: Response): Promise<void> {
  res.json(await ideaSummary());
}

export async function deleteIdea(req: Request, res: Response): Promise<void> {
  const uid = parseIdeaUid(req.params.uid);
  res.json(await withdrawIdea(uid, "deleted", parseDeletion(req.body)));
}
