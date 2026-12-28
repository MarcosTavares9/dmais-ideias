import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PageHeading from "../components/PageHeading";
import StatusBadge from "../components/StatusBadge";
import { useLayout } from "../components/Layout";
import { Alert, Button, Card, Loading } from "../components/ui";
import { applyYear, formatDate, onlyDigits, truncate } from "../lib/format";
import { DEFAULT_SORT, SORT_LABELS, sortIdeas, type Sort, type SortKey } from "../lib/ideaSort";
import { PAGE_SIZE, PAGE_SIZES, pageWindow, paginate } from "../lib/pagination";
import { getSummary, isApiError, searchIdeas, type Idea, type StatusFilter } from "../services/api";
import "./IdeaListPage.scss";

const EMPTY_FILTERS = { authorRe: "", exactRe: false, ideaDate: "", dateFrom: "", dateTo: "", year: "" };
type Filters = typeof EMPTY_FILTERS;
const sameFilters = (a: Filters, b: Filters) => (Object.keys(a) as (keyof Filters)[]).every((key) => a[key] === b[key]);

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: "active", label: "No programa" },
  { value: "pending", label: "Pendentes" },
  { value: "in_review", label: "Em análise" },
  { value: "approved", label: "Aprovadas" },
  { value: "rejected", label: "Reprovadas" },
  { value: "cancelled", label: "Canceladas" },
  { value: "deleted", label: "Excluídas" },
];


export default function IdeaListPage() {
  const [params, setParams] = useSearchParams();
  return <IdeaList key={params.toString()} params={params} reset={(status) =>
    setParams(status === "active" ? {} : { status }, { replace: true })} />;
}

function IdeaList({ params, reset }: { params: URLSearchParams; reset: (status: StatusFilter) => void }) {
  const [status, setStatus] = useState<StatusFilter>(
    STATUS_TABS.find((tab) => tab.value === params.get("status"))?.value ?? "active",
  );
  const { openNewIdea } = useLayout();
  const dateFrom = params.get("dateFrom") ?? "";
  const dateTo = params.get("dateTo") ?? "";
  const initial: Filters = {
    ...EMPTY_FILTERS,
    ideaDate: params.get("ideaDate") ?? "",
    authorRe: params.get("authorRe") ?? "",
    exactRe: params.get("authorMatch") === "exact",
    dateFrom,
    dateTo,
    year: params.get("year") ?? (dateFrom && dateFrom.slice(0, 4) === dateTo.slice(0, 4) ? dateFrom.slice(0, 4) : ""),
  };

  const [draft, setDraft] = useState<Filters>(initial); // o que está digitado
  const [applied, setApplied] = useState<Filters>(initial); // o que foi buscado
  const [results, setResults] = useState<Idea[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  // Anos vêm do banco (null = ainda carregando). Ao abrir, a lista mostra o ano mais recente;
  // o ranking define o próprio intervalo, que pode abranger mais de um ano.
  const [years, setYears] = useState<string[] | null>(null);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE);

  // Mudou a situação, a busca ou a ordem: volta para a primeira página.
  useEffect(() => setPage(1), [status, applied, sort, pageSize]);

  useEffect(() => {
    const controller = new AbortController();
    getSummary(controller.signal)
      .then((summary) => {
        const found = summary.years.map(String);
        setYears(found);
        const first = found[0];
        if (first !== undefined && !params.has("year") && !dateFrom && !dateTo) {
          setDraft((current) => ({ ...current, year: first }));
          setApplied((current) => ({ ...current, year: first }));
        }
      })
      .catch((e: unknown) => {
        if (isApiError(e) && e.kind === "aborted") return;
        setYears([]); // sem os anos, a lista segue sem o filtro de ano
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (years === null) return; // espera saber o ano mais recente antes da primeira busca
    const controller = new AbortController();
    setError(null);
    const { year, dateFrom, dateTo, exactRe, ...rest } = applied;
    searchIdeas({
      status: "all", ...rest, ...applyYear(year, dateFrom, dateTo),
      ...(exactRe ? { authorMatch: "exact" } : {}),
    }, controller.signal)
      .then(setResults)
      .catch((e: unknown) => {
        if (isApiError(e) && e.kind === "aborted") return;
        setError(isApiError(e) ? e.message : "Erro inesperado.");
      });
    return () => controller.abort();
  }, [years, applied, reload]);

  // Busca enquanto digita: aplica o que está digitado 250 ms depois da última tecla.
  useEffect(() => {
    const timer = setTimeout(() => setApplied((current) => (sameFilters(current, draft) ? current : draft)), 250);
    return () => clearTimeout(timer);
  }, [draft]);

  function submit(event: FormEvent) {
    event.preventDefault();
    setApplied(draft);
  }

  function clear() {
    if (params.has("year") || params.has("dateTo") || params.has("dateFrom") || params.has("authorRe")) {
      reset(status);
      return;
    }
    const cleared = { ...EMPTY_FILTERS, year: years?.[0] ?? "" };
    setDraft(cleared);
    setApplied(cleared);
  }

  const set = (key: keyof Filters) => (e: { target: { value: string } }) =>
    setDraft((current) => ({ ...current, [key]: e.target.value }));
  // Clicar na coluna ordena por ela; clicar de novo inverte a direção.
  function sortBy(key: SortKey) {
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "ideaNumber" || key === "ideaDate" ? "desc" : "asc" },
    );
  }
  const matches = (idea: Idea, tab: StatusFilter) => tab === "active"
    ? idea.status !== "deleted" && idea.status !== "cancelled"
    : idea.status === tab;
  const ideas = results?.filter((idea) => matches(idea, status)) ?? null;
  const { exactRe, ...fields } = applied;
  const back = new URLSearchParams({ ...fields, status, ...(exactRe ? { authorMatch: "exact" } : {}) });
  const sorted = ideas ? sortIdeas(ideas, sort) : [];
  const current = paginate(sorted, page, pageSize);
  const filtering = Object.values(applied).some(Boolean);

  return (
    <PageHeading
      title="Ideias"
      description="Fichas do programa D+Ideias."
      actions={<Button variant="primary" onClick={openNewIdea}>Nova ideia</Button>}
    >
      <div className="idea-list">
        <Card>
          <form onSubmit={submit} aria-label="Buscar ideias">
            <div className="idea-list__filters-grid">
              <div>
                <label htmlFor="f-re" className="field-label">RE do autor{draft.exactRe ? " (exato)" : ""}</label>
                <input
                  id="f-re"
                  inputMode="numeric"
                  placeholder="ex.: 43"
                  value={draft.authorRe}
                  onChange={(e) => setDraft((current) => ({ ...current, authorRe: onlyDigits(e.target.value), exactRe: false }))}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="f-date" className="field-label">Data da ficha</label>
                <input id="f-date" type="date" value={draft.ideaDate} onChange={set("ideaDate")} className="field-input" />
              </div>
              <div>
                <label htmlFor="f-from" className="field-label">Período de</label>
                <input id="f-from" type="date" value={draft.dateFrom} onChange={set("dateFrom")} className="field-input" />
              </div>
              <div>
                <label htmlFor="f-to" className="field-label">até</label>
                <input id="f-to" type="date" value={draft.dateTo} onChange={set("dateTo")} className="field-input" />
              </div>
              <div>
                <label htmlFor="f-year" className="field-label">Ano</label>
                <select id="f-year" value={draft.year} onChange={set("year")} className="field-input">
                  <option value="">Todos</option>
                  {(years ?? []).map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="idea-list__filter-actions">
              <Button onClick={clear}>Limpar</Button>
              <Button type="submit" variant="primary">Buscar</Button>
            </div>
          </form>
        </Card>

        <div role="tablist" aria-label="Situação" className="idea-list__tabs">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              role="tab"
              type="button"
              aria-selected={status === tab.value}
              onClick={() => {
                setStatus(tab.value);
              }}
              className={`idea-list__tab ${status === tab.value ? "idea-list__tab--active" : ""}`.trim()}
            >
              {tab.label} {results && <span>({results.filter((idea) => matches(idea, tab.value)).length})</span>}
            </button>
          ))}
        </div>

        {error ? (
          <div className="idea-list__error">
            <Alert kind="error">{error}</Alert>
            <Button onClick={() => setReload((n) => n + 1)}>Tentar de novo</Button>
          </div>
        ) : ideas === null ? (
          <Loading />
        ) : ideas.length === 0 ? (
          <Alert kind="info">
            {filtering ? "Nenhuma ideia encontrada com esses filtros." : "Nenhuma ideia nesta situação."}
          </Alert>
        ) : (
          <>
            <div>
              <p className="idea-list__count" aria-live="polite">
                {ideas.length} {ideas.length === 1 ? "ideia encontrada" : "ideias encontradas"}
              </p>
            </div>

            {/* Tabela no computador e no tablet */}
            <div className="idea-list__table-wrap">
              <table className="idea-list__table">
                <thead className="idea-list__thead">
                  <tr>
                    {(["ideaNumber", "ideaDate", "authorRe", "improvementArea", "status"] as SortKey[]).map((key) => (
                      <th
                        key={key}
                        scope="col"
                        aria-sort={sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
                        className="idea-list__th"
                      >
                        <button
                          type="button"
                          onClick={() => sortBy(key)}
                          className="idea-list__sort-button"
                        >
                          {SORT_LABELS[key]}
                          <span aria-hidden="true" className={`idea-list__sort-icon ${sort.key === key ? "idea-list__sort-icon--active" : ""}`.trim()}>
                            {sort.key === key ? (sort.dir === "asc" ? "▲" : "▼") : "↕"}
                          </span>
                        </button>
                      </th>
                    ))}
                    <th className="idea-list__th"><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody className="idea-list__tbody">
                  {current.items.map((idea) => (
                    <tr key={idea.uid} className="idea-list__row">
                      <td className="idea-list__cell idea-list__cell--number">{idea.ideaNumber}</td>
                      <td className="idea-list__cell idea-list__cell--nowrap">{formatDate(idea.ideaDate)}</td>
                      <td className="idea-list__cell idea-list__cell--nowrap">{idea.authorRe}</td>
                      <td className="idea-list__cell">{truncate(idea.improvementArea, 80)}</td>
                      <td className="idea-list__cell"><StatusBadge status={idea.status} /></td>
                      <td className="idea-list__cell idea-list__cell--actions">
                        <Link
                          state={{ listQuery: back.toString() }} to={`/ideas/${idea.uid}`}
                          className="idea-list__view-link"
                          aria-label={`Ver ideia número ${idea.ideaNumber}`}
                        >
                          Ver
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cartões no celular */}
            <ul className="idea-list__cards">
              {current.items.map((idea) => (
                <li key={idea.uid}>
                  <Link
                    state={{ listQuery: back.toString() }} to={`/ideas/${idea.uid}`}
                    className="idea-list__card"
                  >
                    <div className="idea-list__card-head">
                      <span className="idea-list__card-number">Ideia nº {idea.ideaNumber}</span>
                      <StatusBadge status={idea.status} />
                    </div>
                    <p className="idea-list__card-summary">{truncate(idea.improvementArea, 90)}</p>
                    <p className="idea-list__card-meta">
                      RE {idea.authorRe} · ficha de {formatDate(idea.ideaDate)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>

            {ideas.length > PAGE_SIZES[0] ? (
              <nav className="pagination" aria-label="Paginação">
                <p className="pagination__info" aria-live="polite">
                  Mostrando {current.from}–{current.to} de {ideas.length}
                  {current.totalPages > 1 ? ` · página ${current.page} de ${current.totalPages}` : ""}
                </p>
                <div className="pagination__buttons">
                  <label className="pagination__size">
                    Por página
                    <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
                      {PAGE_SIZES.map((size) => (
                        <option key={size} value={size}>{size}</option>
                      ))}
                    </select>
                  </label>
                {current.totalPages > 1 ? (
                  <div className="pagination__pages">
                    <button type="button" aria-label="Primeira página" disabled={current.page === 1} onClick={() => setPage(1)}>
                      «
                    </button>
                    <button type="button" aria-label="Página anterior" disabled={current.page === 1} onClick={() => setPage(current.page - 1)}>
                      ‹
                    </button>
                    {pageWindow(current.page, current.totalPages).map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-label={`Página ${n}`}
                        aria-current={n === current.page ? "page" : undefined}
                        className={n === current.page ? "is-current" : undefined}
                        onClick={() => setPage(n)}
                      >
                        {n}
                      </button>
                    ))}
                    <button type="button" aria-label="Próxima página" disabled={current.page === current.totalPages} onClick={() => setPage(current.page + 1)}>
                      ›
                    </button>
                    <button type="button" aria-label="Última página" disabled={current.page === current.totalPages} onClick={() => setPage(current.totalPages)}>
                      »
                    </button>
                  </div>
                ) : null}
                </div>
              </nav>
            ) : null}
          </>
        )}
      </div>
    </PageHeading>
  );
}
