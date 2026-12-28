// Dados da ideia usados pela API (camelCase).
export interface CreateIdeaInput {
  authorRe: string;
  improvementArea: string;
  currentProcess: string;
  proposedImprovement: string;
  expectedBenefit: string;
  ideaDate: string; // YYYY-MM-DD
}

export interface Idea extends CreateIdeaInput {
  id: number;
  createdAt: string; // ISO 8601
}

// Linha da tabela ideas (snake_case), como devolvida pelo pg.
export interface IdeaRow {
  id: number;
  author_re: string;
  improvement_area: string;
  current_process: string;
  proposed_improvement: string;
  expected_benefit: string;
  idea_date: string;
  created_at: Date;
}

export function toIdea(row: IdeaRow): Idea {
  return {
    id: row.id,
    authorRe: row.author_re,
    improvementArea: row.improvement_area,
    currentProcess: row.current_process,
    proposedImprovement: row.proposed_improvement,
    expectedBenefit: row.expected_benefit,
    ideaDate: row.idea_date,
    createdAt: row.created_at.toISOString(),
  };
}
