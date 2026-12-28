import type { IdeaStatus } from "../services/api";

const LABELS: Record<IdeaStatus, string> = {
  active: "Ativa",
  cancelled: "Cancelada",
  deleted: "Excluída",
};

const STYLES: Record<IdeaStatus, string> = {
  active: "bg-emerald-100 text-emerald-900 border-emerald-700",
  cancelled: "bg-amber-100 text-amber-900 border-amber-700",
  deleted: "bg-red-100 text-red-900 border-red-700",
};

export function statusLabel(status: IdeaStatus): string {
  return LABELS[status];
}

export default function StatusBadge({ status }: { status: IdeaStatus }) {
  return (
    <span
      className={`inline-block border px-2 py-0.5 text-xs font-bold uppercase tracking-wider ${STYLES[status]}`}
    >
      {LABELS[status]}
    </span>
  );
}
