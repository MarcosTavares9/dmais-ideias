import type { HistoricalStatus } from "../services/api";
import "./StatusBadge.scss";

const LABELS: Record<HistoricalStatus, string> = {
  pending: "Pendente",
  in_review: "Em análise",
  approved: "Aprovada",
  rejected: "Reprovada",
  cancelled: "Cancelada",
  deleted: "Excluída",
};

export function statusLabel(status: HistoricalStatus): string {
  return LABELS[status];
}

export default function StatusBadge({ status }: { status: HistoricalStatus }) {
  return <span className={`status-badge status-badge--${status}`}>{LABELS[status]}</span>;
}
