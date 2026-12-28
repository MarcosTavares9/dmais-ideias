import { pool } from "../database/pool.js";
import { toIdea, type CreateIdeaInput, type Idea, type IdeaRow } from "../models/idea.model.js";

const COLUMNS = `id, author_re, improvement_area, current_process,
  proposed_improvement, expected_benefit, idea_date, created_at`;

export async function insertIdea(input: CreateIdeaInput): Promise<Idea> {
  const { rows } = await pool.query<IdeaRow>(
    `INSERT INTO ideas
       (author_re, improvement_area, current_process, proposed_improvement, expected_benefit, idea_date)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${COLUMNS}`,
    [
      input.authorRe,
      input.improvementArea,
      input.currentProcess,
      input.proposedImprovement,
      input.expectedBenefit,
      input.ideaDate,
    ],
  );

  const row = rows[0];
  if (!row) {
    throw new Error("INSERT não retornou a linha criada.");
  }
  return toIdea(row);
}

export async function findAllIdeas(): Promise<Idea[]> {
  const { rows } = await pool.query<IdeaRow>(`SELECT ${COLUMNS} FROM ideas ORDER BY id DESC`);
  return rows.map(toIdea);
}

export async function findIdeaById(id: number): Promise<Idea | null> {
  const { rows } = await pool.query<IdeaRow>(`SELECT ${COLUMNS} FROM ideas WHERE id = $1`, [id]);
  const row = rows[0];
  return row ? toIdea(row) : null;
}
