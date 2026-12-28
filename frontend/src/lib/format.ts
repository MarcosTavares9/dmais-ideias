// Funções puras de formatação usadas pelas telas.

// "2026-12-28" -> "28/12/2026". Sem usar Date, para não deslocar o dia por fuso horário.
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return year && month && day ? `${day}/${month}/${year}` : isoDate;
}

// Momento do cadastro (ISO UTC) no horário local do navegador.
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

// Data de hoje no fuso local, no formato AAAA-MM-DD (valor do <input type="date">).
export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

// "2026-12-28" -> "28/12"
export function formatDayMonth(isoDate: string): string {
  const [, month, day] = isoDate.split("-");
  return month && day ? `${day}/${month}` : isoDate;
}

// "2026-12-01" -> "dez/26"
export function formatMonthShort(isoDate: string): string {
  const [year, month] = isoDate.split("-");
  const name = MONTHS[Number(month) - 1];
  return year && name ? `${name}/${year.slice(2)}` : isoDate;
}

// Mantém só os dígitos (campo de RE: letras e símbolos digitados ou colados são descartados).
export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

// Período de um ano (AAAA-01-01 a AAAA-12-31) combinado com um período já informado:
// vale sempre o intervalo mais estreito. Sem ano, devolve o período como veio.
export function applyYear(year: string, dateFrom: string, dateTo: string): { dateFrom: string; dateTo: string } {
  if (year === "") return { dateFrom, dateTo };
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;
  return {
    dateFrom: dateFrom !== "" && dateFrom > start ? dateFrom : start,
    dateTo: dateTo !== "" && dateTo < end ? dateTo : end,
  };
}

// Anos oferecidos no filtro: o ano atual e o anterior.
export function yearOptions(count = 2, now: Date = new Date()): string[] {
  return Array.from({ length: count }, (_, i) => String(now.getFullYear() - i));
}
