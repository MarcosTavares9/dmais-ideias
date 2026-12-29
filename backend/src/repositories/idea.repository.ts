import { todayIso } from "../config/calendar.js";
import type { SummaryQuery } from "../validators/idea.validator.js";
import type { PoolClient } from "pg";
import { pool } from "../database/pool.js";
import {
  toIdea,
  type CreateIdeaInput,
  type Idea,
  type IdeaFilters,
  type IdeaRow,
  type IdeaStatus,
  type HistoricalStatus,
} from "../models/idea.model.js";

const COLUMNS = `uid, idea_number, status, status_reason, updated_at, author_re, improvement_area,
  current_process, proposed_improvement, expected_benefit, idea_date, created_at`;

function ideaValues(input: CreateIdeaInput): string[] {
  return [
    input.authorRe,
    input.improvementArea,
    input.currentProcess,
    input.proposedImprovement,
    input.expectedBenefit,
    input.ideaDate,
  ];
}

// "existing" traz TODAS as fichas ativas do mesmo autor e data (a mais recente primeiro).
type CreationResult = { idea: Idea } | { existing: Idea[] };

// O preenchimento com zeros só muda a apresentação. Não converter RE de até 64 dígitos em número.
function authorKey(re: string): string {
  return re.replace(/^0+/, "") || "0";
}

const AUTHOR_KEY_SQL = "coalesce(nullif(ltrim(author_re, '0'), ''), '0')";

// Serializa operações do mesmo RE e data, inclusive se ainda não existir ficha.
async function lockAuthorDate(client: PoolClient, authorRe: string, ideaDate: string): Promise<void> {
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`${authorKey(authorRe)}:${ideaDate}`]);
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
     WHERE ${AUTHOR_KEY_SQL} = $1 AND idea_date = $2 AND status <> 'deleted'
       AND ($3::uuid IS NULL OR uid <> $3::uuid)
     ORDER BY idea_number DESC`,
    [authorKey(authorRe), ideaDate, excludeUid ?? null],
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

export async function findAllIdeas(filters: IdeaFilters) {
  // Só as condições (texto fixo) são montadas aqui; os valores sempre vão por parâmetro.
  const conditions: string[] = [];
  const params: unknown[] = [];
  const add = (condition: string, value: unknown): void => {
    params.push(value);
    conditions.push(condition.replace("?", `$${params.length}`));
  };
  if (filters.status === "active") conditions.push("status <> 'deleted'");
  else if (filters.status !== "all") add("status = ?", filters.status);
  // Busca por trecho no original ou por RE completo com preenchimento diferente.
  if (filters.authorRe !== undefined && filters.authorMatch === "exact") {
    add(`${AUTHOR_KEY_SQL} = ?`, authorKey(filters.authorRe));
  } else if (filters.authorRe !== undefined) {
    params.push(filters.authorRe, authorKey(filters.authorRe));
    conditions.push(`(position($${params.length - 1} in author_re) > 0 OR ${AUTHOR_KEY_SQL} = $${params.length})`);
  }
  if (filters.ideaDate !== undefined) add("idea_date = ?", filters.ideaDate);
  if (filters.dateFrom !== undefined) add("idea_date >= ?", filters.dateFrom);
  if (filters.dateTo !== undefined) add("idea_date <= ?", filters.dateTo);
  if (filters.ideaNumber !== undefined) add("idea_number = ?", filters.ideaNumber);

  const where = conditions.join(" AND ") || "TRUE";
  // Preserva a resposta em lista para clientes que não pedem paginação.
  if (!filters.page) {
    const { rows } = await pool.query<IdeaRow>(
      `SELECT ${COLUMNS} FROM ideas WHERE ${where} ORDER BY idea_number DESC`,
      params,
    );
    return rows.map(toIdea);
  }

  // Só expressões fixas entram na ordenação. O desempate evita saltos entre páginas.
  const columns = {
    ideaNumber: "idea_number",
    authorRe: AUTHOR_KEY_SQL,
    ideaDate: "idea_date",
    improvementArea: "lower(improvement_area)",
    status: "status",
  };
  const direction = filters.dir === "asc" ? "ASC" : "DESC";
  const sort = filters.sort ?? "ideaNumber";
  const order =
    (sort === "authorRe" ? `length(${AUTHOR_KEY_SQL}) ${direction}, ${AUTHOR_KEY_SQL}` : columns[sort]) +
    ` ${direction}, idea_number DESC`;
  const size = filters.pageSize ?? 10;
  const selected = filters.statuses ?? null;
  const selection = `($${params.length + 1}::text[] IS NULL OR status = ANY($${params.length + 1}::text[]))`;
  params.push(selected, size, (filters.page - 1) * size);
  // Uma única consulta mantém as contagens e a página no mesmo snapshot.
  const { rows } = await pool.query<IdeaRow & { counts: Record<IdeaStatus, number>; total: number }>(
    `WITH totals AS (
       SELECT count(*) FILTER (WHERE ${selection})::int AS total,
         json_build_object(
           'pending',count(*) FILTER (WHERE status='pending'),
           'in_review',count(*) FILTER (WHERE status='in_review'),
           'approved',count(*) FILTER (WHERE status='approved'),
           'rejected',count(*) FILTER (WHERE status='rejected'),
           'deleted',count(*) FILTER (WHERE status='deleted')
         ) AS counts FROM ideas WHERE ${where}
     )
     SELECT totals.*, page.* FROM totals LEFT JOIN LATERAL (
       SELECT ${COLUMNS} FROM ideas WHERE ${where} AND ${selection}
       ORDER BY ${order} LIMIT $${params.length - 1} OFFSET $${params.length}
     ) page ON true ORDER BY ${order}`,
    params,
  );
  const { total, counts } = rows[0]!;
  return { items: rows.filter((r) => r.uid).map(toIdea), total, counts, page: filters.page, pageSize: size };
}

interface HistoryRow {
  previousStatus: HistoricalStatus | null;
  newStatus: HistoricalStatus;
  reason: string | null;
  recordedAt: string;
  initialSnapshot: boolean;
}

// Ficha e histórico são lidos no mesmo snapshot, inclusive durante uma decisão concorrente.
export async function findIdeaByUid(uid: string) {
  const { rows } = await pool.query<IdeaRow & { history: HistoryRow[] }>(
    `SELECT ${COLUMNS}, (
       SELECT coalesce(json_agg(json_build_object(
         'previousStatus', h.previous_status, 'newStatus', h.new_status, 'reason', h.reason,
         'recordedAt', h.recorded_at, 'initialSnapshot', h.initial_snapshot
       ) ORDER BY h.recorded_at DESC, h.uid), '[]'::json)
       FROM idea_status_history h WHERE h.idea_uid = ideas.uid
     ) AS history FROM ideas WHERE uid = $1`,
    [uid],
  );
  const row = rows[0];
  return row ? { ...toIdea(row), history: row.history } : null;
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
    if (row.status !== "pending" && row.status !== "in_review") {
      await client.query("ROLLBACK");
      return { outcome: "inactive" };
    }

    if (authorKey(row.author_re) !== authorKey(input.authorRe) || row.idea_date !== input.ideaDate) {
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

// A condição no UPDATE evita que dois pareceres concorrentes sobrescrevam a decisão.
export async function transitionIdea(
  uid: string,
  status: IdeaStatus,
  reason: string | null,
  from: IdeaStatus[],
): Promise<Idea | null> {
  const { rows } = await pool.query<IdeaRow>(
    `UPDATE ideas SET status = $2, status_reason = $3, updated_at = now()
     WHERE uid = $1 AND status = ANY($4::text[]) RETURNING ${COLUMNS}`,
    [uid, status, reason, from],
  );
  return rows[0] ? toIdea(rows[0]) : null;
}

export type RestoreResult =
  | { outcome: "restored"; idea: Idea }
  | { outcome: "invalid" }
  | { outcome: "duplicate"; existing: Idea[] }
  | { outcome: "missing" };

// Volta uma ideia excluída para pendente. Se já existir outra ficha ativa
// do mesmo autor e data, pede confirmação, como no cadastro.
export async function restoreIdea(uid: string, confirmExistingUid?: string): Promise<RestoreResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    // RE e data de uma ficha inativa não mudam (só fichas ativas são editáveis),
    // então podemos lê-los antes de travar a chave autor + data.
    const peek = await client.query<{ author_re: string; idea_date: string }>(
      "SELECT author_re, idea_date FROM ideas WHERE uid = $1",
      [uid],
    );
    const key = peek.rows[0];
    if (!key) {
      await client.query("ROLLBACK");
      return { outcome: "missing" };
    }
    await lockAuthorDate(client, key.author_re, key.idea_date);

    const current = await client.query<IdeaRow>(`SELECT ${COLUMNS} FROM ideas WHERE uid = $1 FOR UPDATE`, [uid]);
    const row = current.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      return { outcome: "missing" };
    }
    if (row.status === "pending") {
      await client.query("COMMIT");
      return { outcome: "restored", idea: toIdea(row) };
    }

    if (row.status !== "deleted") {
      await client.query("ROLLBACK");
      return { outcome: "invalid" };
    }
    const existing = await findActiveDuplicates(client, row.author_re, row.idea_date, uid);
    const latest = existing[0];
    if (latest && latest.uid !== confirmExistingUid) {
      await client.query("ROLLBACK");
      return { outcome: "duplicate", existing };
    }

    const { rows } = await client.query<IdeaRow>(
      `UPDATE ideas SET status = 'pending', status_reason = NULL, updated_at = now() WHERE uid = $1 RETURNING ${COLUMNS}`,
      [uid],
    );
    if (!rows[0]) throw new Error("Restauração sem retorno.");
    const idea = toIdea(rows[0]);
    await client.query("COMMIT");
    return { outcome: "restored", idea };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export interface IdeaSummary {
  yearly: { start: string; total: number }[];
  daily: { start: string; total: number }[];
  recent: { uid: string; authorRe: string; ideaDate: string; improvementArea: string }[];
  counts: Record<"pending" | "in_review" | "approved" | "rejected", number>;
  approvedAuthors: { authorRe: string; total: number }[];
  weekStart: string; // segunda-feira da semana atual
  monthStart: string; // primeiro dia do mês atual
  totalActive: number;
  thisWeek: number;
  thisMonth: number;
  weeks: { start: string; total: number }[]; // da mais antiga para a atual
  months: { start: string; total: number }[];
  topAuthors: { authorRe: string; total: number }[]; // ranking do mês atual
  years: number[]; // anos que têm fichas (data da ficha), do mais recente para o mais antigo
}

const SUMMARY_WEEKS = 12;
const SUMMARY_MONTHS = 6;
const SUMMARY_TOP_AUTHORS = 5;

function ranking(approvedOnly: boolean, from: string | null, to: string) {
  return pool.query<{ authorRe: string; total: number }>(
    `SELECT ${AUTHOR_KEY_SQL} AS "authorRe", count(*)::int AS total
       FROM ideas
      WHERE status <> 'deleted' AND (NOT $2::boolean OR status = 'approved')
        AND ($3::date IS NULL OR idea_date >= $3) AND idea_date <= $4
      GROUP BY 1 ORDER BY total DESC, 1 LIMIT $1`,
    [SUMMARY_TOP_AUTHORS, approvedOnly, from, to],
  );
}

export async function getSummary(query: SummaryQuery): Promise<IdeaSummary> {
  const today = todayIso();
  const start = query.year ? `${query.year}-01-01` : null;
  const end = query.year && query.year < today.slice(0, 4) ? `${query.year}-12-31` : today;
  const from = query.dateFrom ?? (query.dateTo ? null : `${end.slice(0, 7)}-01`);
  const to = query.dateTo && query.dateTo < today ? query.dateTo : today;
  const [years, head, weeks, months, authors, approved, yearly, daily, recent] = await Promise.all([
    pool.query<{ year: number }>(
      "SELECT DISTINCT extract(year FROM idea_date)::int AS year FROM ideas ORDER BY year DESC",
    ),
    pool.query<{
      week_start: string;
      month_start: string;
      total: number;
      this_week: number;
      this_month: number;
      counts: IdeaSummary["counts"];
    }>(
      `WITH bounds AS (
         SELECT greatest($1::date, date_trunc('week',$2::date)::date) AS week_start,
           date_trunc('month',$2::date)::date AS month_start
       )
       SELECT week_start,month_start,
              json_build_object(
                'pending', count(*) FILTER (WHERE status = 'pending'),
                'in_review', count(*) FILTER (WHERE status = 'in_review'),
                'approved', count(*) FILTER (WHERE status = 'approved'),
                'rejected', count(*) FILTER (WHERE status = 'rejected')
              ) AS counts,
              count(uid)::int AS total,
              count(uid) FILTER (WHERE idea_date >= week_start)::int AS this_week,
              count(uid) FILTER (WHERE idea_date >= month_start)::int AS this_month
       FROM bounds LEFT JOIN ideas ON status <> 'deleted' AND idea_date <= $2
         AND ($1::date IS NULL OR idea_date >= $1)
       GROUP BY week_start,month_start`,
      [start, end],
    ),
    pool.query<{ start: string; total: number }>(
      `SELECT s.start, count(i.uid)::int AS total
       FROM (SELECT date_trunc('week', current_date)::date - 7 * g AS start
             FROM generate_series(0, $1::int - 1) AS g) AS s
       LEFT JOIN ideas i ON i.status <> 'deleted' AND i.idea_date <= current_date
                        AND i.idea_date >= s.start AND i.idea_date < s.start + 7
       GROUP BY s.start ORDER BY s.start`,
      [SUMMARY_WEEKS],
    ),
    pool.query<{ start: string; total: number }>(
      `SELECT s.start, count(i.uid)::int AS total
       FROM (SELECT (date_trunc('month', current_date) - make_interval(months => g))::date AS start
             FROM generate_series(0, $1::int - 1) AS g) AS s
       LEFT JOIN ideas i ON i.status <> 'deleted' AND i.idea_date <= current_date
                        AND i.idea_date >= s.start
                        AND i.idea_date < (s.start + interval '1 month')::date
       GROUP BY s.start ORDER BY s.start`,
      [SUMMARY_MONTHS],
    ),
    ranking(false, from, to),
    ranking(true, from, to),
    pool.query<IdeaSummary["yearly"][number]>(
      `SELECT date_trunc('year',idea_date)::date AS start,count(*)::int AS total
       FROM ideas WHERE status <> 'deleted' AND idea_date <= current_date GROUP BY 1 ORDER BY 1`,
    ),
    pool.query<IdeaSummary["daily"][number]>(
      `SELECT idea_date AS start,count(*)::int AS total FROM ideas
       WHERE status <> 'deleted' AND idea_date BETWEEN $1 AND $2 GROUP BY 1 ORDER BY 1`,
      [from, to],
    ),
    pool.query<IdeaSummary["recent"][number]>(
      `SELECT uid,author_re AS "authorRe",idea_date AS "ideaDate",left(improvement_area,120) AS "improvementArea"
       FROM ideas WHERE status <> 'deleted'
         AND idea_date BETWEEN greatest($1::date,date_trunc('week',$2::date)::date) AND $2
       ORDER BY idea_number DESC LIMIT 6`,
      [start, end],
    ),
  ]);
  const row = head.rows[0];
  if (!row) throw new Error("Resumo sem retorno.");
  return {
    yearly: yearly.rows,
    daily: daily.rows,
    recent: recent.rows,
    weekStart: row.week_start,
    monthStart: row.month_start,
    totalActive: row.total,
    thisWeek: row.this_week,
    thisMonth: row.this_month,
    weeks: weeks.rows,
    months: months.rows,
    topAuthors: authors.rows,
    approvedAuthors: approved.rows,
    counts: row.counts,
    years: years.rows.map((r) => r.year),
  };
}
