import { PAGE_SIZES, pageWindow, type Page } from "../lib/pagination";
import "./Pagination.scss";

interface Props {
  current: Omit<Page<unknown>, "items">;
  total: number;
  pageSize: number;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
}

export default function Pagination({ current, total, pageSize, setPage, setPageSize }: Props) {
  if (total <= PAGE_SIZES[0]) return null;
  return (
    <nav className="pagination" aria-label="Paginação">
      <p className="pagination__info" aria-live="polite">
        Mostrando {current.from}–{current.to} de {total}
        {current.totalPages > 1 ? ` · página ${current.page} de ${current.totalPages}` : ""}
      </p>
      <div className="pagination__buttons">
        <label className="pagination__size">
          Por página
          <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        {current.totalPages > 1 ? (
          <div className="pagination__pages">
            <button type="button" aria-label="Primeira página" disabled={current.page === 1} onClick={() => setPage(1)}>
              «
            </button>
            <button
              type="button"
              aria-label="Página anterior"
              disabled={current.page === 1}
              onClick={() => setPage(current.page - 1)}
            >
              ‹
            </button>
            {pageWindow(current.page, current.totalPages).map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`Página ${n}`}
                aria-current={n === current.page ? "page" : undefined}
                className={n === current.page ? "is-current" : undefined}
                onClick={() => setPage(n)}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              aria-label="Próxima página"
              disabled={current.page === current.totalPages}
              onClick={() => setPage(current.page + 1)}
            >
              ›
            </button>
            <button
              type="button"
              aria-label="Última página"
              disabled={current.page === current.totalPages}
              onClick={() => setPage(current.totalPages)}
            >
              »
            </button>
          </div>
        ) : null}
      </div>
    </nav>
  );
}
