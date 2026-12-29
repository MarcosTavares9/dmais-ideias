import { Link } from "react-router-dom";
import { formatDate, truncate } from "../lib/format";
import type { IdeaSummary } from "../services/api";
import { Card } from "./ui";
import "./WeeklyIdeas.scss";

export default function WeeklyIdeas({ title, week, to }: { title: string; week: IdeaSummary["recent"]; to: string }) {
  return (
    <Card>
      <div className="home__week-head">
        <h2 className="home__title">{title}</h2>
        <Link to={to} className="home__week-all">
          Ver todas
        </Link>
      </div>
      {week.length === 0 ? (
        <p className="home__empty">Nenhuma ideia nesta semana.</p>
      ) : (
        <ul className="home__week-list">
          {week.slice(0, 6).map((idea, index) => (
            <li key={idea.uid} className={index >= 3 ? "home__week-extra" : undefined}>
              <Link to={`/ideas/${idea.uid}`} className="home__week-item">
                <p className="home__week-title">{truncate(idea.improvementArea, 70)}</p>
                <p className="home__week-meta">
                  RE {idea.authorRe} · ficha de {formatDate(idea.ideaDate)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
