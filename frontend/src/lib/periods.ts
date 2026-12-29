// Contas de calendário em AAAA-MM-DD, feitas em UTC para o fuso horário não deslocar o dia.

const DAY = 86_400_000;
const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const toMs = (iso: string): number => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};
const toIso = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  return toIso(toMs(iso) + days * DAY);
}

// Segunda-feira da semana da data (a semana vai de segunda a domingo, como no banco).
export function mondayOf(iso: string): string {
  const weekday = new Date(toMs(iso)).getUTCDay(); // 0 = domingo
  return addDays(iso, -((weekday + 6) % 7));
}

export function monthRange(monthStart: string): { from: string; to: string } {
  const [y, m] = monthStart.split("-").map(Number);
  const first = Date.UTC(y ?? 1970, (m ?? 1) - 1, 1);
  const last = new Date(Date.UTC(y ?? 1970, m ?? 1, 0)).getTime(); // dia 0 do mês seguinte
  return { from: toIso(first), to: toIso(last) };
}

export interface Bucket {
  start: string; // primeiro dia da barra (AAAA-MM-DD)
  end: string; // último dia da barra
  label: string;
  total: number;
}

const count = (dates: string[], from: string, to: string): number =>
  dates.filter((d) => d >= from && d <= to).length;

// Semanas que tocam o mês. A primeira e a última ficam cortadas nos limites do mês,
// e só contam as ideias com data dentro do mês.
export function weeksOfMonth(monthStart: string, dates: string[], until?: string): Bucket[] {
  const { from, to: last } = monthRange(monthStart);
  const to = until && until < last ? until : last;
  const result: Bucket[] = [];
  for (let monday = mondayOf(from); monday <= to; monday = addDays(monday, 7)) {
    const start = monday < from ? from : monday;
    const sunday = addDays(monday, 6);
    const end = sunday > to ? to : sunday;
    const [, m1, d1] = start.split("-");
    const [, m2, d2] = end.split("-");
    result.push({ start, end, label: `${d1}/${m1}–${d2}/${m2}`, total: count(dates, start, end) });
  }
  return result;
}

// Uma barra por dia. Nas bordas de um mês, a semana pode ser parcial.
export function daysOfWeek(weekStart: string, dates: string[], end = addDays(weekStart, 6)): Bucket[] {
  return Array.from({ length: Math.min(7, 1 + (toMs(end) - toMs(weekStart)) / DAY) }, (_, i) => {
    const day = addDays(weekStart, i);
    const label = `${WEEKDAYS[new Date(toMs(day)).getUTCDay()]} ${day.slice(8)}`;
    return { start: day, end: day, label, total: count(dates, day, day) };
  });
}

const MONTH_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

// Os 12 meses de um ano, um por barra.
export function monthsOfYear(yearStart: string, dates: string[]): Bucket[] {
  const year = yearStart.slice(0, 4);
  return MONTH_SHORT.map((name, i) => {
    const start = `${year}-${String(i + 1).padStart(2, "0")}-01`;
    const { to } = monthRange(start);
    return { start, end: to, label: name, total: count(dates, start, to) };
  });
}

// Do ano da primeira ideia até o ano atual (sem buracos), um por barra.
export function yearsOf(dates: string[], currentYear: number): Bucket[] {
  const first = dates.reduce((min, d) => Math.min(min, Number(d.slice(0, 4))), currentYear);
  const result: Bucket[] = [];
  for (let year = first; year <= currentYear; year += 1) {
    const start = `${year}-01-01`;
    result.push({ start, end: `${year}-12-31`, label: String(year), total: count(dates, start, `${year}-12-31`) });
  }
  return result;
}

// Ranking de autores: mais ideias primeiro; empate, menor RE primeiro.
export function rankAuthors(authors: string[], limit = 5): { authorRe: string; total: number }[] {
  const totals = new Map<string, number>();
  for (const re of authors) {
    const key = re.replace(/^0+/, "") || "0";
    totals.set(key, (totals.get(key) ?? 0) + 1);
  }
  return [...totals]
    .map(([authorRe, total]) => ({ authorRe, total }))
    .sort((a, b) => b.total - a.total || a.authorRe.localeCompare(b.authorRe))
    .slice(0, limit);
}
