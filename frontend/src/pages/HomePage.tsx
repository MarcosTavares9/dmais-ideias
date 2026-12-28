import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ReviewOverview from "../components/ReviewOverview";
import BarChart from "../components/BarChart";
import PageHeading from "../components/PageHeading";
import { useLayout } from "../components/Layout";
import { Alert, Button, Card, Loading } from "../components/ui";
import { formatDate, formatDayMonth, formatMonthShort, todayIso, truncate } from "../lib/format";
import { addDays, daysOfWeek, monthRange, monthsOfYear, rankAuthors, weeksOfMonth, yearsOf, type Bucket } from "../lib/periods";
import { getSummary, isApiError, searchIdeas, type Idea, type IdeaSummary } from "../services/api";
import "./HomePage.scss";

type Period = "weeks" | "months" | "years";
// Detalhar: de um ano para seus meses, de um mês para suas semanas e de uma semana para seus dias.
type Drill = { kind: "year" | "month" | "week"; start: string };

const MONTH_NAMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const monthTitle = (iso: string) => `${MONTH_NAMES[Number(iso.slice(5, 7)) - 1] ?? ""} de ${iso.slice(0, 4)}`;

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
  const [week, setWeek] = useState<Idea[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [approvedOnly, setApprovedOnly] = useState(false);
  const [period, setPeriod] = useState<Period>("weeks");
  const [reload, setReload] = useState(0);
  // trilha de detalhamento: [] = gráfico geral; [mês] = semanas do mês; [mês, semana] = dias da semana
  const [trail, setTrail] = useState<Drill[]>([]);
  const [detail, setDetail] = useState<Idea[] | null>(null); // ideias do período detalhado
  const [detailError, setDetailError] = useState<string | null>(null);
  const current = trail[trail.length - 1];
  // Onde buscar as ideias: no período detalhado ou, na visão por ano, em todas as datas.
  const scoped = current !== undefined || period === "years";
  // O ranking e o link para as fichas usam os mesmos limites inclusivos.
  const today = todayIso();
  const dateFrom = current?.start ?? (scoped ? undefined : summary?.monthStart);
  let dateTo = today;
  if (current) {
    const end = current.kind === "week" ? addDays(current.start, 6)
      : current.kind === "month" ? monthRange(current.start).to
      : `${current.start.slice(0, 4)}-12-31`;
    if (end < today) dateTo = end;
  }

  function rankingLink(authorRe: string) {
    const params = new URLSearchParams({ authorRe, authorMatch: "exact", dateTo });
    if (approvedOnly) params.set("status", "approved");
    if (dateFrom) params.set("dateFrom", dateFrom);
    return `/ideas?${params}`;
  }

  useEffect(() => {
    if (!scoped) return;
    setDetailError(null);
    if (dateFrom && dateFrom > dateTo) {
      setDetail([]);
      return;
    }
    const controller = new AbortController();
    setDetail(null);
    searchIdeas({ dateFrom: dateFrom ?? "", dateTo }, controller.signal)
      .then(setDetail)
      .catch((e: unknown) => {
        if (isApiError(e) && e.kind === "aborted") return;
        setDetailError(isApiError(e) ? e.message : "Erro inesperado.");
      });
    return () => controller.abort();
  }, [scoped, dateFrom, dateTo]);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    getSummary(controller.signal)
      .then((data) => {
        setSummary(data);
        return searchIdeas({ dateFrom: data.weekStart, dateTo: todayIso() }, controller.signal);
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
      <PageHeading title="Bem-vindo ao D+Ideias" actions={newIdea}>
        <div className="home__error">
          <Alert kind="error">{error}</Alert>
          <Button onClick={() => setReload((n) => n + 1)}>Tentar de novo</Button>
        </div>
      </PageHeading>
    );
  }
  if (!summary) {
    return (
      <PageHeading title="Bem-vindo ao D+Ideias" actions={newIdea}>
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
  let rankHint = "Quem mais contribuiu neste mês.";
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
    rankHint = "Quem mais contribuiu neste período.";
  } else if (!current && period === "years" && detail) {
    buckets = yearsOf(dates, currentYear);
    rankTitle = "Ranking geral";
    rankHint = "Quem mais contribuiu em todos os anos.";
    hint = "Cada barra é um ano. Clique numa barra para ver os meses dele.";
  } else if (period === "weeks") {
    buckets = summary.weeks.map((w) => ({ start: w.start, end: w.start, label: formatDayMonth(w.start), total: w.total }));
    hint = "Cada barra é uma semana (segunda a domingo). Clique numa barra para ver os dias.";
  } else {
    buckets = summary.months.map((m) => ({ start: m.start, end: m.start, label: formatMonthShort(m.start), total: m.total }));
    hint = "Cada barra é um mês. Clique numa barra para ver as semanas dele.";
  }
  // Ranking: acompanha o período escolhido; sem detalhe, é o do mês atual (vem do resumo).
  const ranking = scoped
    ? rankAuthors((detail ?? []).filter((idea) => !approvedOnly || idea.status === "approved").map((idea) => idea.authorRe))
    : approvedOnly ? summary.approvedAuthors : summary.topAuthors;
  if (approvedOnly) rankHint = "Ideias aprovadas por autor, pela data da ficha.";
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
      title="Bem-vindo ao D+Ideias"
      description="Acompanhe as ideias de melhoria: quantas chegaram, quando e quem mais contribui."
      actions={newIdea}
    >
      <div className="home">
        <div className="home__stats">
          <Stat to={`/ideas?dateTo=${today}`} label="No programa" value={summary.totalActive} hint="no total" />
          <Stat to={`/ideas?dateFrom=${summary.weekStart}&dateTo=${today}`} label="Esta semana" value={summary.thisWeek} hint={`desde ${formatDate(summary.weekStart)}`} />
          <Stat to={`/ideas?dateFrom=${summary.monthStart}&dateTo=${today}`} label="Este mês" value={summary.thisMonth} hint={`desde ${formatDate(summary.monthStart)}`} />
        </div>

        <div className="home__charts">
          <Card>
            <div className="home__chart-head">
              <h2 className="home__title">{title}</h2>
              {current ? (
                <Button onClick={() => setTrail((t) => t.slice(0, -1))}>← Voltar</Button>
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
            <p className="home__chart-hint">{hint}</p>
          </Card>

          <ReviewOverview counts={summary.counts} until={today} />
        </div>

        <div className="home__panels">
          <Card>
            <div className="home__chart-head">
              <h2 className="home__title">{rankTitle}</h2>
              <div className="home__toggle" role="group" aria-label="Tipo de ranking">
                {["Participação", "Aprovações"].map((label, i) => (
                  <button key={label} type="button" aria-pressed={approvedOnly === (i === 1)}
                    className={`home__toggle-button ${approvedOnly === (i === 1) ? "home__toggle-button--active" : ""}`}
                    onClick={() => setApprovedOnly(i === 1)}>{label}</button>
                ))}
              </div>
            </div>
            <p className="home__subtitle">{rankHint}</p>
            {scoped && !detail ? (
              <p className="home__empty">Carregando…</p>
            ) : ranking.length === 0 ? (
              <p className="home__empty">Nenhuma ideia neste período.</p>
            ) : (
              <ol className="home__rank-list">
                {ranking.map((author, index) => (
                  <li key={author.authorRe}>
                    <div className="home__rank-row">
                      <span className="home__rank-name">
                        {index + 1}º · RE {author.authorRe}
                      </span>
                      <Link to={rankingLink(author.authorRe)} className="home__rank-link">
                        {author.total} {author.total === 1 ? "ideia" : "ideias"}
                      </Link>
                    </div>
                    <div className="home__rank-track">
                      <div
                        className="home__rank-fill"
                        style={{ width: `${(author.total / top) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card>
            <div className="home__week-head">
              <h2 className="home__title">Ideias desta semana</h2>
              <Link to={`/ideas?dateFrom=${summary.weekStart}&dateTo=${today}`} className="home__week-all">Ver todas</Link>
            </div>
            {week === null ? (
              <p className="home__empty">Carregando…</p>
            ) : week.length === 0 ? (
              <p className="home__empty">Nenhuma ideia nesta semana ainda.</p>
            ) : (
              <ul className="home__week-list">
                {week.slice(0, 6).map((idea, index) => (
                  <li key={idea.uid} className={index >= 3 ? "home__week-extra" : undefined}>
                    <Link to={`/ideas/${idea.uid}`} className="home__week-item">
                      <p className="home__week-title">{truncate(idea.improvementArea, 70)}</p>
                      <p className="home__week-meta">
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
