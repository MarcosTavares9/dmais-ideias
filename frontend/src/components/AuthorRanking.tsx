import { useState } from "react";
import { Link } from "react-router-dom";
import { rankAuthors } from "../lib/periods";
import type { Idea, IdeaSummary } from "../services/api";
import { Card } from "./ui";
import "./AuthorRanking.scss";

interface Props {
  title: string;
  hint: string;
  dateFrom: string | undefined;
  dateTo: string;
  ideas: Idea[];
  monthly: IdeaSummary | undefined;
}

export default function AuthorRanking({ title, hint, dateFrom, dateTo, ideas, monthly }: Props) {
  const [approvedOnly, setApprovedOnly] = useState(false);
  const ranking = monthly
    ? (approvedOnly ? monthly.approvedAuthors : monthly.topAuthors)
    : rankAuthors(ideas.filter((idea) => !approvedOnly || idea.status === "approved").map((idea) => idea.authorRe));
  const top = ranking[0]?.total ?? 1;

  function rankingLink(authorRe: string) {
    const params = new URLSearchParams({ authorRe, authorMatch: "exact", dateTo });
    params.set("status", approvedOnly ? "approved" : "active");
    if (dateFrom) params.set("dateFrom", dateFrom);
    return `/ideas?${params}`;
  }

  return (
    <Card>
      <div className="home__chart-head">
        <h2 className="home__title">{title}</h2>
        <div className="home__toggle" role="group" aria-label="Tipo de ranking">
          {["Participação", "Aprovações"].map((label, i) => (
            <button key={label} type="button" aria-pressed={approvedOnly === (i === 1)}
              className={`home__toggle-button ${approvedOnly === (i === 1) ? "home__toggle-button--active" : ""}`}
              onClick={() => setApprovedOnly(i === 1)}>{label}</button>
          ))}
        </div>
      </div>
      <p className="home__subtitle">{approvedOnly ? "Ideias aprovadas por autor, pela data da ficha." : hint}</p>
      {ranking.length === 0 ? (
        <p className="home__empty">Nenhuma ideia neste período.</p>
      ) : (
        <ol className="home__rank-list">
          {ranking.map((author, index) => (
            <li key={author.authorRe}>
              <div className="home__rank-row">
                <span className="home__rank-name">
                  {index + 1}º · RE {author.authorRe}
                </span>
                <Link to={rankingLink(author.authorRe)} className="home__rank-link">
                  {author.total} {author.total === 1 ? "ideia" : "ideias"}
                </Link>
              </div>
              <div className="home__rank-track">
                <div
                  className="home__rank-fill"
                  style={{ width: `${(author.total / top) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
