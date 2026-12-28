import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BarChart from "../components/BarChart";
import PageHeading from "../components/PageHeading";
import { useLayout } from "../components/Layout";
import { Alert, Button, Card, Loading } from "../components/ui";
import { formatDate, formatDayMonth, formatMonthShort, truncate } from "../lib/format";
import { getSummary, isApiError, searchIdeas, type Idea, type IdeaSummary } from "../services/api";

type Period = "weeks" | "months";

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

  const data =
    period === "weeks"
      ? summary.weeks.map((w) => ({ label: formatDayMonth(w.start), value: w.total }))
      : summary.months.map((m) => ({ label: formatMonthShort(m.start), value: m.total }));
  const description =
    period === "weeks"
      ? `Ideias por semana nas últimas ${data.length} semanas. A última é a semana atual.`
      : `Ideias por mês nos últimos ${data.length} meses. O último é o mês atual.`;
  const top = summary.topAuthors[0]?.total ?? 1;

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
            <h2 className="text-lg font-bold text-navy-900">Evolução das ideias</h2>
            <div role="group" aria-label="Período do gráfico" className="inline-flex rounded-md border border-steel-200 p-0.5">
              {(["weeks", "months"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={period === p}
                  onClick={() => setPeriod(p)}
                  className={`rounded px-3 py-1 text-sm font-semibold ${
                    period === p ? "bg-brand-600 text-white" : "text-steel-600 hover:bg-steel-100"
                  }`}
                >
                  {p === "weeks" ? "Por semana" : "Por mês"}
                </button>
              ))}
            </div>
          </div>
          <BarChart data={data} description={description} />
          <p className="mt-3 text-xs text-steel-600">
            {period === "weeks" ? "Cada barra é uma semana (segunda a domingo), rotulada pelo dia de início." : "Cada barra é um mês."}
          </p>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="text-lg font-bold text-navy-900">Ranking do mês</h2>
            <p className="text-xs text-steel-600">Quem mais teve ideias ativas neste mês.</p>
            {summary.topAuthors.length === 0 ? (
              <p className="mt-4 text-sm text-steel-600">Nenhuma ideia neste mês ainda.</p>
            ) : (
              <ol className="mt-4 space-y-3">
                {summary.topAuthors.map((author, index) => (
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
