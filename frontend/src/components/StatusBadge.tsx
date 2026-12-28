import type { IdeaStatus } from "../services/api";

const LABELS: Record<IdeaStatus, string> = {
  active: "Ativa",
  cancelled: "Cancelada",
  deleted: "Excluída",
};

const STYLES: Record<IdeaStatus, string> = {
  active: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  cancelled: "bg-amber-50 text-amber-800 ring-amber-200",
  deleted: "bg-red-50 text-red-800 ring-red-200",
};

export function statusLabel(status: IdeaStatus): string {
  return LABELS[status];
}

export default function StatusBadge({ status }: { status: IdeaStatus }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${STYLES[status]}`}>
      {LABELS[status]}
    </span>
  );
}
