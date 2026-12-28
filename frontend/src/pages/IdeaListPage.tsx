import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PageHeading from "../components/PageHeading";
import StatusBadge from "../components/StatusBadge";
import { useLayout } from "../components/Layout";
import { Alert, Button, Card, Loading } from "../components/ui";
import { formatDate, truncate } from "../lib/format";
import { isApiError, searchIdeas, type Idea, type IdeaStatus } from "../services/api";

const EMPTY_FILTERS = { authorRe: "", ideaDate: "", dateFrom: "", dateTo: "" };
type Filters = typeof EMPTY_FILTERS;

const STATUS_TABS: { value: IdeaStatus; label: string }[] = [
  { value: "active", label: "Ativas" },
  { value: "cancelled", label: "Canceladas" },
  { value: "deleted", label: "Excluídas" },
];

const fieldClass = "mt-1 w-full rounded-md border border-steel-200 bg-white px-3 py-2";
const labelClass = "block text-xs font-semibold uppercase tracking-wide text-steel-600";

export default function IdeaListPage() {
  const { openNewIdea } = useLayout();
  const [params] = useSearchParams();
  // O ranking da home leva para cá já com o RE preenchido (?authorRe=...).
  const initial: Filters = { ...EMPTY_FILTERS, authorRe: params.get("authorRe") ?? "" };

  const [status, setStatus] = useState<IdeaStatus>("active");
  const [draft, setDraft] = useState<Filters>(initial); // o que está digitado
  const [applied, setApplied] = useState<Filters>(initial); // o que foi buscado
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setIdeas(null);
    setError(null);
    searchIdeas({ status, ...applied }, controller.signal)
      .then(setIdeas)
      .catch((e: unknown) => {
        if (isApiError(e) && e.kind === "aborted") return;
        setError(isApiError(e) ? e.message : "Erro inesperado.");
      });
    return () => controller.abort();
  }, [status, applied, reload]);

  function submit(event: FormEvent) {
    event.preventDefault();
    setApplied(draft);
  }

  function clear() {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
  }

  const set = (key: keyof Filters) => (e: { target: { value: string } }) =>
    setDraft((current) => ({ ...current, [key]: e.target.value }));
  const filtering = Object.values(applied).some((v) => v.trim() !== "");

  return (
    <PageHeading
      title="Ideias"
      description="Fichas do programa D+Ideias."
      actions={<Button variant="primary" onClick={openNewIdea}>Nova ideia</Button>}
    >
      <div className="space-y-5">
        <Card>
          <form onSubmit={submit} aria-label="Buscar ideias">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="f-re" className={labelClass}>RE do autor</label>
                <input
                  id="f-re"
                  inputMode="numeric"
                  placeholder="ex.: 542"
                  value={draft.authorRe}
                  onChange={set("authorRe")}
                  className={fieldClass}
                />
              </div>
              <div>
                <label htmlFor="f-date" className={labelClass}>Data da ficha</label>
                <input id="f-date" type="date" value={draft.ideaDate} onChange={set("ideaDate")} className={fieldClass} />
              </div>
              <div>
                <label htmlFor="f-from" className={labelClass}>Período de</label>
                <input id="f-from" type="date" value={draft.dateFrom} onChange={set("dateFrom")} className={fieldClass} />
              </div>
              <div>
                <label htmlFor="f-to" className={labelClass}>até</label>
                <input id="f-to" type="date" value={draft.dateTo} onChange={set("dateTo")} className={fieldClass} />
              </div>
            </div>
            <p className="mt-2 text-xs text-steel-600">No RE, os zeros à esquerda não importam: 542 encontra 000542.</p>
            <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button onClick={clear}>Limpar</Button>
              <Button type="submit" variant="primary">Buscar</Button>
            </div>
          </form>
        </Card>

        <div role="tablist" aria-label="Situação" className="flex gap-1 overflow-x-auto border-b border-steel-200">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              role="tab"
              type="button"
              aria-selected={status === tab.value}
              onClick={() => setStatus(tab.value)}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm font-semibold ${
                status === tab.value
                  ? "border-brand-600 text-brand-600"
                  : "border-transparent text-steel-600 hover:text-navy-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error ? (
          <div className="space-y-3">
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
            <p className="text-sm text-steel-600" aria-live="polite">
              {ideas.length} {ideas.length === 1 ? "ideia encontrada" : "ideias encontradas"}
            </p>

            {/* Tabela no computador e no tablet */}
            <div className="hidden overflow-hidden rounded-xl border border-steel-100 bg-white shadow-sm md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-steel-50 text-xs uppercase tracking-wide text-steel-600">
                  <tr>
                    <th className="px-4 py-3">Nº</th>
                    <th className="px-4 py-3">RE</th>
                    <th className="px-4 py-3">O que pode ser melhorado</th>
                    <th className="px-4 py-3">Data da ficha</th>
                    <th className="px-4 py-3">Situação</th>
                    <th className="px-4 py-3"><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-steel-100">
                  {ideas.map((idea) => (
                    <tr key={idea.uid} className="hover:bg-brand-50">
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-navy-900">{idea.ideaNumber}</td>
                      <td className="whitespace-nowrap px-4 py-3">{idea.authorRe}</td>
                      <td className="px-4 py-3">{truncate(idea.improvementArea, 80)}</td>
                      <td className="whitespace-nowrap px-4 py-3">{formatDate(idea.ideaDate)}</td>
                      <td className="px-4 py-3"><StatusBadge status={idea.status} /></td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/ideas/${idea.uid}`}
                          className="rounded-md border border-steel-200 px-3 py-1 text-xs font-semibold hover:bg-white"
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
            <ul className="space-y-3 md:hidden">
              {ideas.map((idea) => (
                <li key={idea.uid}>
                  <Link
                    to={`/ideas/${idea.uid}`}
                    className="block rounded-xl border border-steel-100 bg-white p-4 shadow-sm active:bg-brand-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-navy-900">Nº {idea.ideaNumber}</span>
                      <StatusBadge status={idea.status} />
                    </div>
                    <p className="mt-1 text-sm text-steel-800">{truncate(idea.improvementArea, 90)}</p>
                    <p className="mt-2 text-xs text-steel-600">
                      RE {idea.authorRe} · ficha de {formatDate(idea.ideaDate)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </PageHeading>
  );
}
