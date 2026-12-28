import type { PoolClient } from "pg";
import { pool } from "../database/pool.js";
import { toIdea, type CreateIdeaInput, type Idea, type IdeaFilters, type IdeaRow, type IdeaStatus } from "../models/idea.model.js";

const COLUMNS = `uid, idea_number, status, status_reason, updated_at, author_re, improvement_area,
  current_process, proposed_improvement, expected_benefit, idea_date, created_at`;

function ideaValues(input: CreateIdeaInput): string[] {
  return [
    input.authorRe, input.improvementArea, input.currentProcess,
    input.proposedImprovement, input.expectedBenefit, input.ideaDate,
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
     WHERE ${AUTHOR_KEY_SQL} = $1 AND idea_date = $2 AND status = 'active'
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

export async function findAllIdeas(filters: IdeaFilters): Promise<Idea[]> {
  // Só as condições (texto fixo) são montadas aqui; os valores sempre vão por parâmetro.
  const conditions = ["status = $1"];
  const params: unknown[] = [filters.status];
  const add = (condition: string, value: unknown): void => {
    params.push(value);
    conditions.push(condition.replace("?", `$${params.length}`));
  };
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

export async function retireIdea(uid: string, status: "deleted" | "cancelled", reason: string): Promise<Idea | null> {
  const { rows } = await pool.query<IdeaRow>(
    `UPDATE ideas SET status = $2, status_reason = $3, updated_at = now()
     WHERE uid = $1 AND status = 'active' RETURNING ${COLUMNS}`,
    [uid, status, reason],
  );
  return rows[0] ? toIdea(rows[0]) : null;
}

export type RestoreResult =
  | { outcome: "restored"; idea: Idea }
  | { outcome: "duplicate"; existing: Idea[] }
  | { outcome: "missing" };

// Volta uma ideia cancelada ou excluída para ativa. Se já existir outra ficha ativa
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
    if (row.status === "active") {
      await client.query("COMMIT");
      return { outcome: "restored", idea: toIdea(row) };
    }

    const existing = await findActiveDuplicates(client, row.author_re, row.idea_date, uid);
    const latest = existing[0];
    if (latest && latest.uid !== confirmExistingUid) {
      await client.query("ROLLBACK");
      return { outcome: "duplicate", existing };
    }

    const { rows } = await client.query<IdeaRow>(
      `UPDATE ideas SET status = 'active', status_reason = NULL, updated_at = now() WHERE uid = $1 RETURNING ${COLUMNS}`,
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

// Só fichas ativas, agrupadas pela data da ficha (idea_date). Semanas começam na segunda.
// Períodos sem ideias aparecem com total 0, para o gráfico não ter buracos.
export async function getSummary(): Promise<IdeaSummary> {
  const [years, head, weeks, months, authors] = await Promise.all([
    pool.query<{ year: number }>(
      "SELECT DISTINCT extract(year FROM idea_date)::int AS year FROM ideas ORDER BY year DESC",
    ),
    pool.query<{ week_start: string; month_start: string; total: number; this_week: number; this_month: number }>(
      `SELECT date_trunc('week', current_date)::date AS week_start,
              date_trunc('month', current_date)::date AS month_start,
              count(*) FILTER (WHERE status = 'active' AND idea_date <= current_date)::int AS total,
              count(*) FILTER (WHERE status = 'active'
                               AND idea_date BETWEEN date_trunc('week', current_date)::date AND current_date)::int AS this_week,
              count(*) FILTER (WHERE status = 'active'
                               AND idea_date BETWEEN date_trunc('month', current_date)::date AND current_date)::int AS this_month
       FROM ideas`,
    ),
    pool.query<{ start: string; total: number }>(
      `SELECT s.start, count(i.uid)::int AS total
       FROM (SELECT date_trunc('week', current_date)::date - 7 * g AS start
             FROM generate_series(0, $1::int - 1) AS g) AS s
       LEFT JOIN ideas i ON i.status = 'active' AND i.idea_date <= current_date
                        AND i.idea_date >= s.start AND i.idea_date < s.start + 7
       GROUP BY s.start ORDER BY s.start`,
      [SUMMARY_WEEKS],
    ),
    pool.query<{ start: string; total: number }>(
      `SELECT s.start, count(i.uid)::int AS total
       FROM (SELECT (date_trunc('month', current_date) - make_interval(months => g))::date AS start
             FROM generate_series(0, $1::int - 1) AS g) AS s
       LEFT JOIN ideas i ON i.status = 'active' AND i.idea_date <= current_date
                        AND i.idea_date >= s.start
                        AND i.idea_date < (s.start + interval '1 month')::date
       GROUP BY s.start ORDER BY s.start`,
      [SUMMARY_MONTHS],
    ),
    // Ranking do mês atual: quem mais teve ideias ativas (empate: RE menor primeiro).
    pool.query<{ author_re: string; total: number }>(
      `SELECT ${AUTHOR_KEY_SQL} AS author_re, count(*)::int AS total
       FROM ideas
       WHERE status = 'active' AND idea_date BETWEEN date_trunc('month', current_date)::date AND current_date
       GROUP BY 1 ORDER BY total DESC, author_re LIMIT $1`,
      [SUMMARY_TOP_AUTHORS],
    ),
  ]);
  const row = head.rows[0];
  if (!row) throw new Error("Resumo sem retorno.");
  return {
    weekStart: row.week_start,
    monthStart: row.month_start,
    totalActive: row.total,
    thisWeek: row.this_week,
    thisMonth: row.this_month,
    weeks: weeks.rows,
    months: months.rows,
    topAuthors: authors.rows.map((r) => ({ authorRe: r.author_re, total: r.total })),
    years: years.rows.map((r) => r.year),
  };
}
