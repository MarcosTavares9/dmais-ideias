import { formatDate } from "../lib/format";
import { Link } from "react-router-dom";
import type { IdeaSummary, ReviewStatus } from "../services/api";
import { Card } from "./ui";
import "./ReviewOverview.scss";

const ROWS: { status: ReviewStatus; label: string }[] = [
  { status: "pending", label: "Pendentes" },
  { status: "in_review", label: "Em análise" },
  { status: "approved", label: "Aprovadas" },
  { status: "rejected", label: "Reprovadas" },
];
const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

export default function ReviewOverview({
  counts,
  from,
  until,
}: {
  counts: IdeaSummary["counts"];
  from: string;
  until: string;
}) {
  const decided = counts.approved + counts.rejected;
  const total = decided + counts.pending + counts.in_review;
  const approval = decided ? percent.format(counts.approved / decided) : "—";
  const portions = ROWS.map(({ status, label }, index) => {
    const prior = ROWS.slice(0, index).reduce((sum, row) => sum + counts[row.status], 0);
    return { status, label, count: counts[status], start: prior / (total || 1), share: counts[status] / (total || 1) };
  });

  return (
    <Card className="review">
      <h2 className="review__title">Situação das ideias</h2>
      <p className="review__caption">
        {formatDate(from)} a {formatDate(until)} · sem excluídas
      </p>
      <div className="review__body">
        <div className="review__ring">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="43" pathLength="100" className="review__track" />
            {portions.map(
              ({ status, start, share }) =>
                share > 0 && (
                  <circle
                    key={status}
                    cx="50"
                    cy="50"
                    r="43"
                    pathLength="100"
                    className={`review__${status}`}
                    strokeDasharray={`${share * 100} 100`}
                    strokeDashoffset={-start * 100}
                  />
                ),
            )}
          </svg>
          <strong>{total}</strong>
          <span>ideias</span>
        </div>
        <table className="review__table" aria-label="Distribuição de ideias por situação">
          <thead>
            <tr>
              <th>Situação</th>
              <th>Qtd.</th>
              <th>%</th>
            </tr>
          </thead>
          <tbody>
            {portions.map(({ status, label, count, share }) => (
              <tr key={status}>
                <th scope="row">
                  <Link to={`/ideas?status=${status}&dateFrom=${from}&dateTo=${until}`}>
                    <span className={`review__${status}`} />
                    {label}
                  </Link>
                </th>
                <td>{count}</td>
                <td>{percent.format(share)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="review__rate">
        <div>
          <h3>Taxa de aprovação</h3>
          <p>{decided ? `${counts.approved} de ${decided} com decisão` : "Ainda não há decisões"}</p>
        </div>
        <strong>{approval}</strong>
      </div>
    </Card>
  );
}
