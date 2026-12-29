import { Link } from "react-router-dom";
import { formatDate, truncate } from "../lib/format";
import { SORT_LABELS, type Sort, type SortKey } from "../lib/ideaSort";
import type { Idea } from "../services/api";
import StatusBadge from "./StatusBadge";
import "./IdeaTable.scss";

interface Props {
  items: Idea[];
  sort: Sort;
  sortBy: (key: SortKey) => void;
  listQuery: string;
}

export default function IdeaTable({ items, sort, sortBy, listQuery }: Props) {
  return (
    <>
      {/* Tabela no computador e no tablet */}
      <div className="idea-list__table-wrap">
        <table className="idea-list__table">
          <thead className="idea-list__thead">
            <tr>
              {(["ideaNumber", "ideaDate", "authorRe", "improvementArea", "status"] as SortKey[]).map((key) => (
                <th
                  key={key}
                  scope="col"
                  aria-sort={sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
                  className="idea-list__th"
                >
                  <button type="button" onClick={() => sortBy(key)} className="idea-list__sort-button">
                    {SORT_LABELS[key]}
                    <span
                      aria-hidden="true"
                      className={`idea-list__sort-icon ${sort.key === key ? "idea-list__sort-icon--active" : ""}`.trim()}
                    >
                      {sort.key === key ? (sort.dir === "asc" ? "▲" : "▼") : "↕"}
                    </span>
                  </button>
                </th>
              ))}
              <th className="idea-list__th">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody className="idea-list__tbody">
            {items.map((idea) => (
              <tr key={idea.uid} className="idea-list__row">
                <td className="idea-list__cell idea-list__cell--number">{idea.ideaNumber}</td>
                <td className="idea-list__cell idea-list__cell--nowrap">{formatDate(idea.ideaDate)}</td>
                <td className="idea-list__cell idea-list__cell--nowrap">{idea.authorRe}</td>
                <td className="idea-list__cell">{truncate(idea.improvementArea, 80)}</td>
                <td className="idea-list__cell">
                  <StatusBadge status={idea.status} />
                </td>
                <td className="idea-list__cell idea-list__cell--actions">
                  <Link
                    state={{ listQuery }}
                    to={`/ideas/${idea.uid}`}
                    className="idea-list__view-link"
                    aria-label={`Ver ideia número ${idea.ideaNumber}`}
                  >
                    Ver
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cartões no celular */}
      <ul className="idea-list__cards">
        {items.map((idea) => (
          <li key={idea.uid}>
            <Link state={{ listQuery }} to={`/ideas/${idea.uid}`} className="idea-list__card">
              <div className="idea-list__card-head">
                <span className="idea-list__card-number">Ideia nº {idea.ideaNumber}</span>
                <StatusBadge status={idea.status} />
              </div>
              <p className="idea-list__card-summary">{truncate(idea.improvementArea, 90)}</p>
              <p className="idea-list__card-meta">
                RE {idea.authorRe} · ficha de {formatDate(idea.ideaDate)}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
