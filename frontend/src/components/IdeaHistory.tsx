import { formatDateTime } from "../lib/format";
import type { StatusEvent } from "../services/api";
import StatusBadge, { statusLabel } from "./StatusBadge";
import { Card } from "./ui";
import "./IdeaHistory.scss";

export default function IdeaHistory({ events }: { events: StatusEvent[] }) {
  return (
    <Card>
      <h2 className="idea-detail__history-title">Histórico de situações</h2>
      <ol className="idea-detail__history">
        {events.map((event, index) => (
          <li key={index}>
            <time dateTime={event.recordedAt}>{formatDateTime(event.recordedAt)}</time>
            <div>
              {event.previousStatus
                ? statusLabel(event.previousStatus) + " → "
                : event.initialSnapshot
                  ? "Situação na migração · "
                  : "Cadastro · "}
              <StatusBadge status={event.newStatus} />
              {event.reason && <p className="idea-detail__reason">{event.reason}</p>}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
