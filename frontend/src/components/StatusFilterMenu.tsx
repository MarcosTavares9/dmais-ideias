import { useEffect, useId, useRef, useState } from "react";
import { REVIEW_STATUSES, type IdeaPage, type IdeaStatus } from "../services/api";
import "./StatusFilterMenu.scss";

const STATUSES: IdeaStatus[] = [...REVIEW_STATUSES, "deleted"];
const LABELS: Record<IdeaStatus, string> = {
  pending: "Pendentes",
  in_review: "Em análise",
  approved: "Aprovadas",
  rejected: "Reprovadas",
  deleted: "Excluídas",
};

// Todos controla as quatro situações do programa. Excluídas é independente.
export function selectedStatuses(params: URLSearchParams): IdeaStatus[] {
  const values = params.getAll("status");
  const selected = STATUSES.filter((status) => values.includes(status));
  return selected.length ? selected : [...REVIEW_STATUSES];
}

interface Props {
  counts: IdeaPage["counts"];
  selected: IdeaStatus[];
  onChange: (values: IdeaStatus[]) => void;
}

export default function StatusFilterMenu({ counts, selected, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const all = REVIEW_STATUSES.every((status) => selected.includes(status));
  const deleted = selected.includes("deleted");
  const label = all
    ? deleted
      ? "Todos + excluídas"
      : "Todos"
    : !selected.length
      ? "Nenhuma"
      : selected.length === 1 && selected[0]
        ? LABELS[selected[0]]
        : `${selected.length} situações`;

  useEffect(() => {
    if (!open) return;
    panel.current?.scrollIntoView({ block: "nearest" });
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function toggleAll() {
    const next: IdeaStatus[] = all ? [] : [...REVIEW_STATUSES];
    if (deleted) next.push("deleted");
    onChange(next);
  }

  function toggle(status: IdeaStatus) {
    const next = selected.includes(status) ? selected.filter((s) => s !== status) : [...selected, status];
    onChange(next);
  }

  return (
    <div
      className="status-filter"
      ref={root}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") close();
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="status-filter__trigger"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 7h4m4 0h10M3 17h10m4 0h4" />
          <circle cx="9" cy="7" r="2" />
          <circle cx="15" cy="17" r="2" />
        </svg>
        <span>Situação</span>
        <strong>{label}</strong>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div ref={panel} id={id} role="group" aria-label="Filtrar por situação" className="status-filter__panel">
          <p>Filtrar por situação</p>
          <label className="status-filter__all">
            <input type="checkbox" checked={all} onChange={toggleAll} />
            Todos <span>{REVIEW_STATUSES.reduce((sum, key) => sum + counts[key], 0)}</span>
          </label>
          {STATUSES.map((status) => (
            <label key={status}>
              <input type="checkbox" checked={selected.includes(status)} onChange={() => toggle(status)} />
              <i aria-hidden="true" className={`status-filter__dot status-filter__dot--${status}`} />
              {LABELS[status]}
              <span>{counts[status]}</span>
            </label>
          ))}
          <button type="button" className="status-filter__done" onClick={close}>
            Concluir
          </button>
        </div>
      )}
    </div>
  );
}
