// Dados da ideia usados pela API (camelCase).
export interface CreateIdeaInput {
  authorRe: string;
  improvementArea: string;
  currentProcess: string;
  proposedImprovement: string;
  expectedBenefit: string;
  ideaDate: string; // YYYY-MM-DD
}

export const IDEA_STATUSES = ["pending", "in_review", "approved", "rejected", "deleted"] as const;
export type IdeaStatus = (typeof IDEA_STATUSES)[number];
// As fichas migradas mantêm os eventos anteriores à migração 005.
export type HistoricalStatus = IdeaStatus | "cancelled";

// Filtros da listagem (todos opcionais, exceto o status, que assume "active").
// Os filtros se combinam com E.
export interface IdeaFilters {
  status: IdeaStatus | "active" | "all";
  page?: number;
  pageSize?: number;
  statuses?: IdeaStatus[];
  sort?: "ideaNumber" | "authorRe" | "ideaDate" | "improvementArea" | "status";
  dir?: "asc" | "desc";
  authorRe?: string;
  authorMatch?: "exact"; // sem este parâmetro, busca por trecho
  ideaDate?: string; // data exata da ficha
  dateFrom?: string; // início do período (inclusive)
  dateTo?: string; // fim do período (inclusive)
  ideaNumber?: number;
}

export interface Idea extends CreateIdeaInput {
  uid: string;
  ideaNumber: number;
  status: IdeaStatus;
  statusReason: string | null; // justificativa da situação atual
  updatedAt: string | null;
  createdAt: string; // ISO 8601
}

// Linha da tabela ideas (snake_case), como devolvida pelo pg.
export interface IdeaRow {
  uid: string;
  idea_number: number;
  status: IdeaStatus;
  status_reason: string | null;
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
    statusReason: row.status_reason,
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
