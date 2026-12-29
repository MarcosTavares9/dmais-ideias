import { formatDate, formatDayMonth, formatMonthShort } from "./format";
import { addDays, daysOfWeek, monthRange, monthsOfYear, weeksOfMonth, yearsOf, type Bucket } from "./periods";
import type { IdeaSummary } from "../services/api";

export type Period = "weeks" | "months" | "years";
export type Drill = Pick<Bucket, "start" | "end"> & { kind: "year" | "month" | "week" };

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
export const monthTitle = (iso: string) => `${MONTH_NAMES[Number(iso.slice(5, 7)) - 1] ?? ""} de ${iso.slice(0, 4)}`;

export function dashboardRange(period: Period, trail: Drill[], today: string) {
  const current = trail.at(-1);
  const scoped = current !== undefined || period === "years";
  const dateFrom = current?.start ?? (scoped ? undefined : `${today.slice(0, 7)}-01`);
  const dateTo = current && current.end < today ? current.end : today;

  // Só a seleção explícita de um ano muda os cards e a distribuição anual.
  const year = (trail[0]?.kind === "year" ? trail[0].start : today).slice(0, 4);
  const yearStart = `${year}-01-01`;
  const pastYear = year < today.slice(0, 4);
  const cutoff = pastYear ? `${year}-12-31` : today;
  return { current, dateFrom, dateTo, year, yearStart, pastYear, cutoff };
}

export function chartSeries(period: Period, current: Drill | undefined, today: string, summary: IdeaSummary) {
  const dates: string[] = [];
  const currentYear = Number(today.slice(0, 4));
  let buckets: Bucket[];
  let title = "Evolução das ideias";
  let hint: string;
  let rankTitle = "Ranking do mês";
  let rankHint = "Quem mais contribuiu neste mês.";
  if (current) {
    if (current.kind === "year") {
      buckets = monthsOfYear(current.start, dates);
      title = `Meses de ${current.start.slice(0, 4)}`;
      rankTitle = `Ranking de ${current.start.slice(0, 4)}`;
      hint = "Clique num mês para ver as semanas dele.";
    } else if (current.kind === "month") {
      buckets = weeksOfMonth(current.start, dates, current.end);
      title = `Semanas de ${monthTitle(current.start)}`;
      rankTitle = `Ranking de ${monthTitle(current.start)}`;
      hint = "Clique numa semana para ver os dias dela.";
    } else {
      buckets = daysOfWeek(current.start, dates, current.end);
      const range =
        current.start === current.end
          ? formatDate(current.start)
          : `${formatDayMonth(current.start)} a ${formatDate(current.end)}`;
      title = `Ideias de ${range}`;
      rankTitle = `Ranking de ${range}`;
      hint = "Cada barra representa um dia do período selecionado.";
    }
    rankHint = "Quem mais contribuiu neste período.";
  } else if (period === "years") {
    buckets = yearsOf(
      summary.yearly.map((entry) => entry.start),
      currentYear,
    );
    rankTitle = "Ranking geral";
    rankHint = "Quem mais contribuiu em todos os anos.";
    hint = "Cada barra é um ano. Clique numa barra para ver os meses dele.";
  } else if (period === "weeks") {
    buckets = summary.weeks.map((w) => ({
      start: w.start,
      end: addDays(w.start, 6),
      label: formatDayMonth(w.start),
      total: w.total,
    }));
    hint = "Cada barra é uma semana (segunda a domingo). Clique numa barra para ver os dias.";
  } else {
    buckets = summary.months.map((m) => ({
      start: m.start,
      end: monthRange(m.start).to,
      label: formatMonthShort(m.start),
      total: m.total,
    }));
    hint = "Cada barra é um mês. Clique numa barra para ver as semanas dele.";
  }

  // A API entrega totais por dia ou ano. O navegador apenas preenche lacunas
  // e agrupa os dias nos limites de calendário das barras.
  if (current || period === "years") {
    const totals = current ? summary.daily : summary.yearly;
    for (const bucket of buckets) {
      bucket.total = totals.reduce(
        (sum, row) => (row.start >= bucket.start && row.start <= bucket.end ? sum + row.total : sum),
        0,
      );
    }
  }

  // O detalhe usa o intervalo exibido, inclusive nas semanas parciais e no mês em curso.
  const visible = buckets.filter((b) => b.start <= today).map((b) => (b.end > today ? { ...b, end: today } : b));
  return { buckets: visible, title, hint, rankTitle, rankHint };
}
