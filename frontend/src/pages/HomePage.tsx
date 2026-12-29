import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ReviewOverview from "../components/ReviewOverview";
import BarChart from "../components/BarChart";
import PageHeading from "../components/PageHeading";
import { useLayout } from "../components/Layout";
import { Alert, Button, Card, Loading } from "../components/ui";
import { formatDate, formatDayMonth, todayIso } from "../lib/format";
import { chartSeries, dashboardRange, monthTitle, type Period, type Drill } from "../lib/dashboard";
import WeeklyIdeas from "../components/WeeklyIdeas";
import AuthorRanking from "../components/AuthorRanking";
import { getSummary, isApiError, searchIdeas, type Idea, type IdeaSummary } from "../services/api";
import "./HomePage.scss";

function Stat({ to, label, value, hint }: { to: string; label: string; value: number; hint?: string }) {
  return (
    <Link className="stat" to={to}>
      <p className="stat__label">{label}</p>
      <p className="stat__value">{value}</p>
      {hint ? <p className="stat__hint">{hint}</p> : null}
    </Link>
  );
}

export default function HomePage() {
  const [summary, setSummary] = useState<IdeaSummary | null>(null);
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>("weeks");
  const [reload, setReload] = useState(0);
  // trilha de detalhamento: [] = gráfico geral; [mês] = semanas do mês; [mês, semana] = dias da semana
  const [trail, setTrail] = useState<Drill[]>([]);
  const today = todayIso();
  const { current, scoped, dateFrom, dateTo, year, yearStart, pastYear, cutoff, monthStart, weekStart, firstDay }
    = dashboardRange(period, trail, today);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    setIdeas(null);
    Promise.all([
      getSummary(controller.signal),
      searchIdeas({ dateFrom: firstDay, dateTo: today, status: "active" }, controller.signal),
    ]).then(([data, rows]) => {
      setSummary(data);
      setIdeas(rows);
    }).catch((e: unknown) => {
      if (isApiError(e) && e.kind === "aborted") return;
      setError(isApiError(e) ? e.message : "Erro inesperado.");
    });
    return () => controller.abort();
  }, [reload, firstDay, today]);

  const { openNewIdea } = useLayout();
  const newIdea = <Button variant="primary" onClick={openNewIdea}>Nova ideia</Button>;

  if (error) {
    return (
      <PageHeading title="Bem-vindo ao D+Ideias" actions={newIdea}>
        <div className="home__error">
          <Alert kind="error">{error}</Alert>
          <Button onClick={() => setReload((n) => n + 1)}>Tentar de novo</Button>
        </div>
      </PageHeading>
    );
  }
  if (!summary || !ideas) {
    return (
      <PageHeading title="Bem-vindo ao D+Ideias" actions={newIdea}>
        <Loading />
      </PageHeading>
    );
  }

  const annual = ideas.filter(({ ideaDate }) => ideaDate >= yearStart && ideaDate <= cutoff);
  const week = annual.filter(({ ideaDate }) => ideaDate >= weekStart);
  const month = annual.filter(({ ideaDate }) => ideaDate >= monthStart);
  const detail = ideas.filter(({ ideaDate }) => (!dateFrom || ideaDate >= dateFrom) && ideaDate <= dateTo);
  const periodLink = (start: string) => `/ideas?status=active&dateFrom=${start}&dateTo=${cutoff}`;
  const weekRange = weekStart === cutoff ? formatDate(cutoff) : `${formatDayMonth(weekStart)} a ${formatDate(cutoff)}`;
  const monthName = monthTitle(cutoff);

  const { buckets, title, hint, rankTitle, rankHint } =
    chartSeries(period, current, detail.map((idea) => idea.ideaDate), today, summary);
  const counts = { pending: 0, in_review: 0, approved: 0, rejected: 0 };
  for (const idea of annual) {
    if (idea.status !== "deleted") counts[idea.status]++;
  }

  const data = buckets.map((b) => ({ label: b.label, value: b.total }));
  const description = `${title}.`;
  function select(index: number) {
    const bucket = buckets[index];
    if (!bucket) return;
    const { start, end } = bucket;
    const next: Drill["kind"] = !current ? (period === "years" ? "year" : period === "months" ? "month" : "week")
      : current.kind === "year" ? "month" : "week";
    setTrail((t) => [...t, { kind: next, start, end }]);
  }

  return (
    <PageHeading
      title="Bem-vindo ao D+Ideias"
      description="Acompanhe as ideias de melhoria: quantas chegaram, quando e quem mais contribui."
      actions={newIdea}
    >
      <div className="home">
        <div className="home__stats">
          <Stat to={periodLink(yearStart)} label={`Programa ${year}`} value={annual.length}
            hint={pastYear ? "Total do ano" : `Até ${formatDate(cutoff)}`} />
          <Stat to={periodLink(weekStart)} label={pastYear ? "Última semana" : "Esta semana"} value={week.length} hint={weekRange} />
          <Stat to={periodLink(monthStart)} label={monthName.charAt(0).toUpperCase() + monthName.slice(1)}
            value={month.length} hint={`${formatDayMonth(monthStart)} a ${formatDate(cutoff)}`} />
        </div>

        <div className="home__charts">
          <Card>
            <div className="home__chart-head">
              <h2 className="home__title">{title}</h2>
              {current ? (
                <Button onClick={() => setTrail((t) => t.slice(0, -1))}>Voltar</Button>
              ) : (
              <div role="group" aria-label="Período do gráfico" className="home__toggle">
                {(["weeks", "months", "years"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={period === p}
                    onClick={() => {
                      setPeriod(p);
                      setTrail([]);
                    }}
                    className={`home__toggle-button ${period === p ? "home__toggle-button--active" : ""}`.trim()}
                  >
                    {p === "weeks" ? "Por semana" : p === "months" ? "Por mês" : "Por ano"}
                  </button>
                ))}
              </div>
              )}
            </div>
            <BarChart
              data={data}
              description={description}
              highlightLast={!current}
              {...(current?.kind === "week" ? {} : { onSelect: select })}
            />
            <p className="home__chart-hint">{hint}</p>
          </Card>

          <ReviewOverview counts={counts} from={yearStart} until={cutoff} />
        </div>

        <div className="home__panels">
          <AuthorRanking title={rankTitle} hint={rankHint} ideas={detail} monthly={scoped ? undefined : summary}
            dateFrom={dateFrom} dateTo={dateTo} />
          <WeeklyIdeas title={pastYear ? `Última semana de ${year}` : "Ideias desta semana"}
            week={week} to={periodLink(weekStart)} />
        </div>
      </div>
    </PageHeading>
  );
}
