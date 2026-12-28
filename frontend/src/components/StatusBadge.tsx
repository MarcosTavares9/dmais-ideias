import type { IdeaStatus } from "../services/api";
import "./StatusBadge.scss";

const LABELS: Record<IdeaStatus, string> = {
  active: "Ativa",
  cancelled: "Cancelada",
  deleted: "Excluída",
};

export function statusLabel(status: IdeaStatus): string {
  return LABELS[status];
}

export default function StatusBadge({ status }: { status: IdeaStatus }) {
  return <span className={`status-badge status-badge--${status}`}>{LABELS[status]}</span>;
}
