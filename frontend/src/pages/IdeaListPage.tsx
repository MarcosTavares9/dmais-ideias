import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import PageHeading from "../components/PageHeading";
import StatusFilterMenu, { selectedStatuses } from "../components/StatusFilterMenu";
import IdeaTable from "../components/IdeaTable";
import Pagination from "../components/Pagination";
import { useLayout } from "../components/Layout";
import { Alert, Button, Card, Loading } from "../components/ui";
import { applyYear, onlyDigits } from "../lib/format";
import { DEFAULT_SORT, type Sort, type SortKey } from "../lib/ideaSort";
import { PAGE_SIZE } from "../lib/pagination";
import { REVIEW_STATUSES, getSummary, isApiError, searchIdeas, type IdeaPage } from "../services/api";
import "./IdeaListPage.scss";

const EMPTY_FILTERS = { authorRe: "", exactRe: false, ideaDate: "", dateFrom: "", dateTo: "", year: "" };
type Filters = typeof EMPTY_FILTERS;
const sameFilters = (a: Filters, b: Filters) => (Object.keys(a) as (keyof Filters)[]).every((key) => a[key] === b[key]);

export default function IdeaListPage() {
  const [params, setParams] = useSearchParams();
  return <IdeaList key={params.toString()} params={params} reset={() => setParams({}, { replace: true })} />;
}

function IdeaList({ params, reset }: { params: URLSearchParams; reset: () => void }) {
  const [statuses, setStatuses] = useState(() => selectedStatuses(params));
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
  const [results, setResults] = useState<IdeaPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  // Anos vêm do banco (null = ainda carregando). Ao abrir, a lista mostra o ano mais recente;
  // o ranking define o próprio intervalo, que pode abranger mais de um ano.
  const [years, setYears] = useState<string[] | null>(null);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE);

  const defaultYear = !params.has("year") && !dateFrom && !dateTo;

  useEffect(() => {
    const controller = new AbortController();
    getSummary(controller.signal)
      .then((summary) => {
        const found = summary.years.map(String);
        setYears(found);
        const first = found[0];
        if (first !== undefined && defaultYear) {
          setDraft((current) => ({ ...current, year: first }));
          setApplied((current) => ({ ...current, year: first }));
        }
      })
      .catch((e: unknown) => {
        if (isApiError(e) && e.kind === "aborted") return;
        setYears([]); // sem os anos, a lista segue sem o filtro de ano
      });
    return () => controller.abort();
  }, [defaultYear]);

  useEffect(() => {
    if (years === null) return; // espera saber o ano mais recente antes da primeira busca
    const controller = new AbortController();
    setError(null);
    const { year, dateFrom, dateTo, exactRe, ...rest } = applied;
    searchIdeas(
      {
        page,
        pageSize,
        statuses,
        sort: sort.key,
        dir: sort.dir,
        status: "all",
        ...rest,
        ...applyYear(year, dateFrom, dateTo),
        ...(exactRe ? { authorMatch: "exact" } : {}),
      },
      controller.signal,
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        const last = Math.max(1, Math.ceil(result.total / pageSize));
        if (page > last) setPage(last);
        else setResults(result);
      })
      .catch((e: unknown) => {
        if (isApiError(e) && e.kind === "aborted") return;
        setError(isApiError(e) ? e.message : "Erro inesperado.");
      });
    return () => controller.abort();
  }, [years, applied, reload, statuses, sort, page, pageSize]);

  // Busca enquanto digita: aplica o que está digitado 250 ms depois da última tecla.
  useEffect(() => {
    if (sameFilters(applied, draft)) return;
    const timer = setTimeout(() => {
      setPage(1);
      setApplied(draft);
    }, 250);
    return () => clearTimeout(timer);
  }, [draft, applied]);

  function submit(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setApplied(draft);
  }

  function clear() {
    if (params.size) {
      reset();
      return;
    }
    setPage(1);
    setStatuses([...REVIEW_STATUSES]);
    const cleared = { ...EMPTY_FILTERS, year: years?.[0] ?? "" };
    setDraft(cleared);
    setApplied(cleared);
  }

  const set = (key: keyof Filters) => (e: { target: { value: string } }) =>
    setDraft((current) => ({ ...current, [key]: e.target.value }));
  // Clicar na coluna ordena por ela; clicar de novo inverte a direção.
  function sortBy(key: SortKey) {
    setPage(1);
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "ideaNumber" || key === "ideaDate" ? "desc" : "asc" },
    );
  }
  const total = statuses.length ? (results?.total ?? 0) : 0;
  const items = statuses.length ? (results?.items ?? []) : [];
  const { exactRe, ...fields } = applied;
  const back = new URLSearchParams({ ...fields, ...(exactRe ? { authorMatch: "exact" } : {}) });
  for (const status of statuses) back.append("status", status);
  const current = {
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    from: (page - 1) * pageSize + 1,
    to: (page - 1) * pageSize + items.length,
  };
  const filtering = Object.values(applied).some(Boolean);

  return (
    <PageHeading
      title="Ideias"
      description="Fichas do programa D+Ideias."
      actions={
        <Button variant="primary" onClick={openNewIdea}>
          Nova ideia
        </Button>
      }
    >
      <div className="idea-list">
        <Card className="idea-list__filters">
          <form onSubmit={submit} aria-label="Buscar ideias">
            <div className="idea-list__filters-grid">
              <div>
                <label htmlFor="f-re" className="field-label">
                  RE do autor{draft.exactRe ? " (exato)" : ""}
                </label>
                <input
                  id="f-re"
                  inputMode="numeric"
                  placeholder="ex.: 43"
                  value={draft.authorRe}
                  onChange={(e) =>
                    setDraft((current) => ({ ...current, authorRe: onlyDigits(e.target.value), exactRe: false }))
                  }
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="f-date" className="field-label">
                  Data da ficha
                </label>
                <input
                  id="f-date"
                  type="date"
                  value={draft.ideaDate}
                  onChange={set("ideaDate")}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="f-from" className="field-label">
                  Período de
                </label>
                <input
                  id="f-from"
                  type="date"
                  value={draft.dateFrom}
                  onChange={set("dateFrom")}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="f-to" className="field-label">
                  até
                </label>
                <input id="f-to" type="date" value={draft.dateTo} onChange={set("dateTo")} className="field-input" />
              </div>
              <div>
                <label htmlFor="f-year" className="field-label">
                  Ano
                </label>
                <select id="f-year" value={draft.year} onChange={set("year")} className="field-input">
                  <option value="">Todos</option>
                  {(years ?? []).map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="idea-list__filter-actions">
              <Button onClick={clear}>Limpar</Button>
              <Button type="submit" variant="primary">
                Buscar
              </Button>
            </div>
          </form>
        </Card>

        {results && !error && (
          <div className="idea-list__toolbar">
            <p className="idea-list__count" aria-live="polite">
              <strong>{total}</strong> {total === 1 ? "ideia encontrada" : "ideias encontradas"}
            </p>
            <StatusFilterMenu
              counts={results.counts}
              selected={statuses}
              onChange={(next) => {
                setPage(1);
                setStatuses(next);
              }}
            />
          </div>
        )}

        {error ? (
          <div className="idea-list__error">
            <Alert kind="error">{error}</Alert>
            <Button onClick={() => setReload((n) => n + 1)}>Tentar de novo</Button>
          </div>
        ) : results === null ? (
          <Loading />
        ) : total === 0 ? (
          <Alert kind="info">
            {!statuses.length
              ? "Selecione uma situação para ver as ideias."
              : filtering
                ? "Nenhuma ideia encontrada com esses filtros."
                : "Nenhuma ideia nesta situação."}
          </Alert>
        ) : (
          <>
            <IdeaTable items={items} sort={sort} sortBy={sortBy} listQuery={back.toString()} />
            <Pagination
              current={current}
              total={total}
              pageSize={pageSize}
              setPage={setPage}
              setPageSize={(size) => {
                setPage(1);
                setPageSize(size);
              }}
            />
          </>
        )}
      </div>
    </PageHeading>
  );
}
