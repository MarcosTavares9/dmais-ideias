import type { PoolClient } from "pg";
import { pool } from "../database/pool.js";
import { toIdea, type CreateIdeaInput, type Idea, type IdeaFilters, type IdeaRow, type IdeaStatus } from "../models/idea.model.js";

const COLUMNS = `uid, idea_number, status, updated_at, author_re, improvement_area,
  current_process, proposed_improvement, expected_benefit, idea_date, created_at`;

function ideaValues(input: CreateIdeaInput): string[] {
  return [
    input.authorRe, input.improvementArea, input.currentProcess,
    input.proposedImprovement, input.expectedBenefit, input.ideaDate,
  ];
}

// "existing" traz TODAS as fichas ativas do mesmo autor e data (a mais recente primeiro).
type CreationResult = { idea: Idea } | { existing: Idea[] };

// Serializa operações do mesmo RE e data, inclusive se ainda não existir ficha.
async function lockAuthorDate(client: PoolClient, authorRe: string, ideaDate: string): Promise<void> {
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`${authorRe}:${ideaDate}`]);
}

// Fichas ativas do mesmo autor e data, da mais recente para a mais antiga
// (ignorando a própria ficha, na edição).
async function findActiveDuplicates(
  client: PoolClient,
  authorRe: string,
  ideaDate: string,
  excludeUid?: string,
): Promise<Idea[]> {
  const { rows } = await client.query<IdeaRow>(
    `SELECT ${COLUMNS} FROM ideas
     WHERE author_re = $1 AND idea_date = $2 AND status = 'active'
       AND ($3::uuid IS NULL OR uid <> $3::uuid)
     ORDER BY idea_number DESC`,
    [authorRe, ideaDate, excludeUid ?? null],
  );
  return rows.map(toIdea);
}

export async function insertIdea(input: CreateIdeaInput, confirmExistingUid?: string): Promise<CreationResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    await lockAuthorDate(client, input.authorRe, input.ideaDate);
    const existing = await findActiveDuplicates(client, input.authorRe, input.ideaDate);
    const latest = existing[0];
    // Cada confirmação vale apenas enquanto essa for a ficha ativa mais recente.
    if (latest && latest.uid !== confirmExistingUid) {
      await client.query("COMMIT");
      return { existing };
    }

    const { rows } = await client.query<IdeaRow>(
      `INSERT INTO ideas
         (author_re, improvement_area, current_process, proposed_improvement, expected_benefit, idea_date)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${COLUMNS}`,
      ideaValues(input),
    );
    if (!rows[0]) throw new Error("Cadastro sem retorno.");
    const idea = toIdea(rows[0]);
    await client.query("COMMIT");
    return { idea };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function findAllIdeas(filters: IdeaFilters): Promise<Idea[]> {
  // Só as condições (texto fixo) são montadas aqui; os valores sempre vão por parâmetro.
  const conditions = ["status = $1"];
  const params: unknown[] = [filters.status];
  const add = (condition: string, value: unknown): void => {
    params.push(value);
    conditions.push(condition.replace("?", `$${params.length}`));
  };
  if (filters.authorRe !== undefined) add("author_re = ?", filters.authorRe);
  if (filters.ideaDate !== undefined) add("idea_date = ?", filters.ideaDate);
  if (filters.dateFrom !== undefined) add("idea_date >= ?", filters.dateFrom);
  if (filters.dateTo !== undefined) add("idea_date <= ?", filters.dateTo);
  if (filters.ideaNumber !== undefined) add("idea_number = ?", filters.ideaNumber);

  const { rows } = await pool.query<IdeaRow>(
    `SELECT ${COLUMNS} FROM ideas WHERE ${conditions.join(" AND ")} ORDER BY idea_number DESC`,
    params,
  );
  return rows.map(toIdea);
}

export async function findIdeaByUid(uid: string): Promise<Idea | null> {
  const { rows } = await pool.query<IdeaRow>(`SELECT ${COLUMNS} FROM ideas WHERE uid = $1`, [uid]);
  return rows[0] ? toIdea(rows[0]) : null;
}

export type ReplaceResult =
  | { outcome: "updated"; idea: Idea }
  | { outcome: "duplicate"; existing: Idea[] }
  | { outcome: "missing" }
  | { outcome: "inactive" };

// A mesma regra do cadastro vale na edição: se a edição levar a ficha para um
// autor + data que já têm outra ficha ativa, pede confirmação. A checagem só
// acontece quando o RE ou a data mudam, para não perguntar de novo ao corrigir
// apenas os textos de uma ficha cuja duplicidade já foi confirmada.
export async function replaceIdea(
  uid: string,
  input: CreateIdeaInput,
  confirmExistingUid?: string,
): Promise<ReplaceResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    await lockAuthorDate(client, input.authorRe, input.ideaDate);
    const current = await client.query<{ status: IdeaStatus; author_re: string; idea_date: string }>(
      "SELECT status, author_re, idea_date FROM ideas WHERE uid = $1 FOR UPDATE",
      [uid],
    );
    const row = current.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      return { outcome: "missing" };
    }
    if (row.status !== "active") {
      await client.query("ROLLBACK");
      return { outcome: "inactive" };
    }

    if (row.author_re !== input.authorRe || row.idea_date !== input.ideaDate) {
      const existing = await findActiveDuplicates(client, input.authorRe, input.ideaDate, uid);
      const latest = existing[0];
      if (latest && latest.uid !== confirmExistingUid) {
        await client.query("ROLLBACK");
        return { outcome: "duplicate", existing };
      }
    }

    const { rows } = await client.query<IdeaRow>(
      `UPDATE ideas SET author_re = $1, improvement_area = $2, current_process = $3,
         proposed_improvement = $4, expected_benefit = $5, idea_date = $6, updated_at = now()
       WHERE uid = $7 RETURNING ${COLUMNS}`,
      [...ideaValues(input), uid],
    );
    if (!rows[0]) throw new Error("Edição sem retorno.");
    const idea = toIdea(rows[0]);
    await client.query("COMMIT");
    return { outcome: "updated", idea };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function retireIdea(uid: string, status: "deleted" | "cancelled"): Promise<Idea | null> {
  const { rows } = await pool.query<IdeaRow>(
    `UPDATE ideas SET status = $2, updated_at = now()
     WHERE uid = $1 AND status = 'active' RETURNING ${COLUMNS}`,
    [uid, status],
  );
  return rows[0] ? toIdea(rows[0]) : null;
}
