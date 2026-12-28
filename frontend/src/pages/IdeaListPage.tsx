import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import PageHeading from "../components/PageHeading";
import StatusBadge from "../components/StatusBadge";
import { Alert, Button, Loading } from "../components/ui";
import { formatDate, truncate } from "../lib/format";
import { isApiError, searchIdeas, type Idea, type IdeaSearch, type IdeaStatus } from "../services/api";

const EMPTY_FILTERS = { authorRe: "", ideaNumber: "", ideaDate: "", dateFrom: "", dateTo: "" };
type Filters = typeof EMPTY_FILTERS;

const STATUS_TABS: { value: IdeaStatus; label: string }[] = [
  { value: "active", label: "Ativas" },
  { value: "cancelled", label: "Canceladas" },
  { value: "deleted", label: "Excluídas" },
];

const fieldClass = "mt-1 w-full border-2 border-steel-400 bg-white px-2 py-1.5";
const labelClass = "block text-xs font-bold uppercase tracking-wider";

export default function IdeaListPage() {
  const [status, setStatus] = useState<IdeaStatus>("active");
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS); // o que está digitado
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS); // o que foi buscado
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const search: IdeaSearch = { status, ...applied };
    setIdeas(null);
    setError(null);
    searchIdeas(search, controller.signal)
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeading title="Ideias" description="Fichas do programa D+Ideias cadastradas." />
        <Link
          to="/ideas/new"
          className="border-2 border-steel-900 bg-safety-500 px-4 py-2 text-sm font-bold uppercase tracking-wider hover:bg-safety-300"
        >
          Nova ideia
        </Link>
      </div>

      <form onSubmit={submit} className="border-2 border-steel-900 bg-white p-4" aria-label="Buscar ideias">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="f-re" className={labelClass}>RE do autor</label>
            <input id="f-re" inputMode="numeric" value={draft.authorRe} onChange={set("authorRe")} className={fieldClass} />
          </div>
          <div>
            <label htmlFor="f-num" className={labelClass}>Nº da ideia</label>
            <input id="f-num" inputMode="numeric" value={draft.ideaNumber} onChange={set("ideaNumber")} className={fieldClass} />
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
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <Button onClick={clear}>Limpar</Button>
          <Button type="submit" variant="primary">Buscar</Button>
        </div>
      </form>

      <div role="tablist" aria-label="Situação" className="flex gap-1 border-b-4 border-steel-900">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            role="tab"
            type="button"
            aria-selected={status === tab.value}
            onClick={() => setStatus(tab.value)}
            className={`px-4 py-2 text-sm font-bold uppercase tracking-wider ${
              status === tab.value ? "bg-steel-900 text-white" : "bg-steel-100 hover:bg-steel-200"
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
          <div className="overflow-x-auto border-2 border-steel-900 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-steel-900 text-xs uppercase tracking-wider text-white">
                <tr>
                  <th className="px-3 py-2">Ideia</th>
                  <th className="px-3 py-2">RE</th>
                  <th className="px-3 py-2">O que pode ser melhorado</th>
                  <th className="px-3 py-2">Data da ficha</th>
                  <th className="px-3 py-2">Situação</th>
                  <th className="px-3 py-2"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel-100">
                {ideas.map((idea) => (
                  <tr key={idea.uid} className="hover:bg-steel-50">
                    <td className="whitespace-nowrap px-3 py-2 font-bold">Ideia {idea.ideaNumber}</td>
                    <td className="whitespace-nowrap px-3 py-2">{idea.authorRe}</td>
                    <td className="px-3 py-2">{truncate(idea.improvementArea, 90)}</td>
                    <td className="whitespace-nowrap px-3 py-2">{formatDate(idea.ideaDate)}</td>
                    <td className="px-3 py-2"><StatusBadge status={idea.status} /></td>
                    <td className="px-3 py-2 text-right">
                      <Link
                        to={`/ideas/${idea.uid}`}
                        className="border-2 border-steel-900 px-3 py-1 text-xs font-bold uppercase hover:bg-steel-100"
                        aria-label={`Ver ideia ${idea.ideaNumber}`}
                      >
                        Ver
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
