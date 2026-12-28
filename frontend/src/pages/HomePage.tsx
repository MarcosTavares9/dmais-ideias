import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BarChart from "../components/BarChart";
import PageHeading from "../components/PageHeading";
import { useLayout } from "../components/Layout";
import { Alert, Button, Card, Loading } from "../components/ui";
import { formatDate, formatDayMonth, formatMonthShort, truncate } from "../lib/format";
import { addDays, daysOfWeek, monthRange, monthsOfYear, rankAuthors, weeksOfMonth, yearsOf, type Bucket } from "../lib/periods";
import { getSummary, isApiError, searchIdeas, type Idea, type IdeaSummary } from "../services/api";

type Period = "weeks" | "months" | "years";
// Detalhar: de um ano para seus meses, de um mês para suas semanas e de uma semana para seus dias.
type Drill = { kind: "year" | "month" | "week"; start: string };

const MONTH_NAMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const monthTitle = (iso: string) => `${MONTH_NAMES[Number(iso.slice(5, 7)) - 1] ?? ""} de ${iso.slice(0, 4)}`;

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <Card>
      <p className="text-sm font-medium text-steel-600">{label}</p>
      <p className="mt-1 text-4xl font-extrabold text-navy-900">{value}</p>
      {hint ? <p className="mt-1 text-xs text-steel-600">{hint}</p> : null}
    </Card>
  );
}

export default function HomePage() {
  const [summary, setSummary] = useState<IdeaSummary | null>(null);
  const [week, setWeek] = useState<Idea[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>("weeks");
  const [reload, setReload] = useState(0);
  // trilha de detalhamento: [] = gráfico geral; [mês] = semanas do mês; [mês, semana] = dias da semana
  const [trail, setTrail] = useState<Drill[]>([]);
  const [detail, setDetail] = useState<Idea[] | null>(null); // ideias do período detalhado
  const [detailError, setDetailError] = useState<string | null>(null);
  const current = trail[trail.length - 1];
  // Onde buscar as ideias: no período detalhado ou, na visão por ano, em todas as datas.
  const scoped = current !== undefined || period === "years";
  const scopeKey = current ? `${current.kind}:${current.start}` : period === "years" ? "all" : "";

  useEffect(() => {
    if (!scoped) return;
    let search: { dateFrom?: string; dateTo?: string } = {};
    if (current?.kind === "year") search = { dateFrom: current.start, dateTo: `${current.start.slice(0, 4)}-12-31` };
    else if (current?.kind === "month") search = { dateFrom: monthRange(current.start).from, dateTo: monthRange(current.start).to };
    else if (current?.kind === "week") search = { dateFrom: current.start, dateTo: addDays(current.start, 6) };
    const controller = new AbortController();
    setDetail(null);
    setDetailError(null);
    searchIdeas(search, controller.signal)
      .then(setDetail)
      .catch((e: unknown) => {
        if (isApiError(e) && e.kind === "aborted") return;
        setDetailError(isApiError(e) ? e.message : "Erro inesperado.");
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey]);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    getSummary(controller.signal)
      .then((data) => {
        setSummary(data);
        return searchIdeas({ dateFrom: data.weekStart }, controller.signal);
      })
      .then(setWeek)
      .catch((e: unknown) => {
        if (isApiError(e) && e.kind === "aborted") return;
        setError(isApiError(e) ? e.message : "Erro inesperado.");
      });
    return () => controller.abort();
  }, [reload]);

  const { openNewIdea } = useLayout();
  const newIdea = <Button variant="primary" onClick={openNewIdea}>Nova ideia</Button>;

  if (error) {
    return (
      <PageHeading title="Início" actions={newIdea}>
        <div className="space-y-3">
          <Alert kind="error">{error}</Alert>
          <Button onClick={() => setReload((n) => n + 1)}>Tentar de novo</Button>
        </div>
      </PageHeading>
    );
  }
  if (!summary) {
    return (
      <PageHeading title="Início" actions={newIdea}>
        <Loading />
      </PageHeading>
    );
  }

  // Barras do gráfico, conforme o nível: geral, anos, meses de um ano, semanas de um mês ou dias de uma semana.
  const dates = (detail ?? []).map((i) => i.ideaDate);
  const currentYear = Number(summary.monthStart.slice(0, 4));
  let buckets: Bucket[] | null = null;
  let title = "Evolução das ideias";
  let hint: string;
  let rankTitle = "Ranking do mês";
  let rankHint = "Quem mais teve ideias ativas neste mês.";
  if (current && detail) {
    if (current.kind === "year") {
      buckets = monthsOfYear(current.start, dates);
      title = `Meses de ${current.start.slice(0, 4)}`;
      rankTitle = `Ranking de ${current.start.slice(0, 4)}`;
      hint = "Clique num mês para ver as semanas dele.";
    } else if (current.kind === "month") {
      buckets = weeksOfMonth(current.start, dates);
      title = `Semanas de ${monthTitle(current.start)}`;
      rankTitle = `Ranking de ${monthTitle(current.start)}`;
      hint = "Clique numa semana para ver os dias dela.";
    } else {
      buckets = daysOfWeek(current.start, dates);
      title = `Dias da semana de ${formatDate(current.start)}`;
      rankTitle = `Ranking da semana de ${formatDate(current.start)}`;
      hint = "Cada barra é um dia, de segunda a domingo.";
    }
    rankHint = "Quem mais teve ideias ativas neste período.";
  } else if (!current && period === "years" && detail) {
    buckets = yearsOf(dates, currentYear);
    rankTitle = "Ranking geral";
    rankHint = "Quem mais teve ideias ativas, em todos os anos.";
    hint = "Cada barra é um ano. Clique numa barra para ver os meses dele.";
  } else if (period === "weeks") {
    buckets = summary.weeks.map((w) => ({ start: w.start, end: w.start, label: formatDayMonth(w.start), total: w.total }));
    hint = "Cada barra é uma semana (segunda a domingo). Clique numa barra para ver os dias.";
  } else {
    buckets = summary.months.map((m) => ({ start: m.start, end: m.start, label: formatMonthShort(m.start), total: m.total }));
    hint = "Cada barra é um mês. Clique numa barra para ver as semanas dele.";
  }
  // Ranking: acompanha o período escolhido; sem detalhe, é o do mês atual (vem do resumo).
  const ranking = scoped ? rankAuthors((detail ?? []).map((i) => i.authorRe)) : summary.topAuthors;
  const data = (buckets ?? []).map((b) => ({ label: b.label, value: b.total }));
  const starts = (buckets ?? []).map((b) => b.start);
  const description = `${title}.`;
  function select(index: number) {
    const start = starts[index];
    if (!start) return;
    const next: Drill["kind"] = !current ? (period === "years" ? "year" : period === "months" ? "month" : "week")
      : current.kind === "year" ? "month" : "week";
    setTrail((t) => [...t, { kind: next, start }]);
  }
  const top = ranking[0]?.total ?? 1;

  return (
    <PageHeading
      title="Início"
      description="Ideias cadastradas por semana e por mês, pela data da ficha."
      actions={newIdea}
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Ideias ativas" value={summary.totalActive} hint="no total" />
          <Stat label="Esta semana" value={summary.thisWeek} hint={`desde ${formatDate(summary.weekStart)}`} />
          <Stat label="Este mês" value={summary.thisMonth} hint={`desde ${formatDate(summary.monthStart)}`} />
        </div>

        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-navy-900">{title}</h2>
            {current ? (
              <Button onClick={() => setTrail((t) => t.slice(0, -1))}>← Voltar</Button>
            ) : (
            <div role="group" aria-label="Período do gráfico" className="inline-flex rounded-md border border-steel-200 p-0.5">
              {(["weeks", "months", "years"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={period === p}
                  onClick={() => {
                    setPeriod(p);
                    setTrail([]);
                  }}
                  className={`rounded px-3 py-1 text-sm font-semibold ${
                    period === p ? "bg-brand-600 text-white" : "text-steel-600 hover:bg-steel-100"
                  }`}
                >
                  {p === "weeks" ? "Por semana" : p === "months" ? "Por mês" : "Por ano"}
                </button>
              ))}
            </div>
            )}
          </div>
          {scoped && detailError ? (
            <Alert kind="error">{detailError}</Alert>
          ) : (scoped && !detail) || !buckets ? (
            <Loading />
          ) : (
            <BarChart
              data={data}
              description={description}
              highlightLast={!current}
              {...(current?.kind === "week" ? {} : { onSelect: select })}
            />
          )}
          <p className="mt-3 text-xs text-steel-600">{hint}</p>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="text-lg font-bold text-navy-900">{rankTitle}</h2>
            <p className="text-xs text-steel-600">{rankHint}</p>
            {scoped && !detail ? (
              <p className="mt-4 text-sm text-steel-600">Carregando…</p>
            ) : ranking.length === 0 ? (
              <p className="mt-4 text-sm text-steel-600">Nenhuma ideia neste período.</p>
            ) : (
              <ol className="mt-4 space-y-3">
                {ranking.map((author, index) => (
                  <li key={author.authorRe}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-navy-900">
                        {index + 1}º · RE {author.authorRe}
                      </span>
                      <Link to={`/ideas?authorRe=${author.authorRe}`} className="text-brand-600 hover:underline">
                        {author.total} {author.total === 1 ? "ideia" : "ideias"}
                      </Link>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-steel-100">
                      <div
                        className="h-2 rounded-full bg-brand-600"
                        style={{ width: `${(author.total / top) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card>
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-bold text-navy-900">Ideias desta semana</h2>
              <Link to="/ideas" className="text-sm text-brand-600 hover:underline">Ver todas</Link>
            </div>
            {week === null ? (
              <p className="mt-4 text-sm text-steel-600">Carregando…</p>
            ) : week.length === 0 ? (
              <p className="mt-4 text-sm text-steel-600">Nenhuma ideia nesta semana ainda.</p>
            ) : (
              <ul className="mt-3 divide-y divide-steel-100">
                {week.slice(0, 6).map((idea) => (
                  <li key={idea.uid}>
                    <Link to={`/ideas/${idea.uid}`} className="block py-2.5 hover:bg-steel-50">
                      <p className="text-sm font-semibold text-navy-900">{truncate(idea.improvementArea, 70)}</p>
                      <p className="text-xs text-steel-600">
                        RE {idea.authorRe} · ficha de {formatDate(idea.ideaDate)}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </PageHeading>
  );
}
