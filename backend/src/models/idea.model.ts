// Dados da ideia usados pela API (camelCase).
export interface CreateIdeaInput {
  authorRe: string;
  improvementArea: string;
  currentProcess: string;
  proposedImprovement: string;
  expectedBenefit: string;
  ideaDate: string; // YYYY-MM-DD
}

export const IDEA_STATUSES = ["active", "cancelled", "deleted"] as const;
export type IdeaStatus = typeof IDEA_STATUSES[number];

// Filtros da listagem (todos opcionais, exceto o status, que assume "active").
// Os filtros se combinam com E.
export interface IdeaFilters {
  status: IdeaStatus;
  authorRe?: string;
  ideaDate?: string; // data exata da ficha
  dateFrom?: string; // início do período (inclusive)
  dateTo?: string; // fim do período (inclusive)
  ideaNumber?: number;
}

export interface Idea extends CreateIdeaInput {
  uid: string;
  ideaNumber: number;
  status: IdeaStatus;
  updatedAt: string | null;
  createdAt: string; // ISO 8601
}

// Linha da tabela ideas (snake_case), como devolvida pelo pg.
export interface IdeaRow {
  uid: string;
  idea_number: number;
  status: IdeaStatus;
  updated_at: Date | null;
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
    uid: row.uid,
    ideaNumber: row.idea_number,
    status: row.status,
    updatedAt: row.updated_at?.toISOString() ?? null,
    authorRe: row.author_re,
    improvementArea: row.improvement_area,
    currentProcess: row.current_process,
    proposedImprovement: row.proposed_improvement,
    expectedBenefit: row.expected_benefit,
    ideaDate: row.idea_date,
    createdAt: row.created_at.toISOString(),
  };
}
