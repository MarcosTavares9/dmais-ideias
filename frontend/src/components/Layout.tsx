import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { createIdea } from "../services/api";
import IdeaFormModal from "./IdeaFormModal";
import "./Layout.scss";

// Ícones simples em SVG (sem biblioteca), herdam a cor do texto.
const icon = (path: ReactNode) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="icon" fill="none" stroke="currentColor"
       strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {path}
  </svg>
);

const navItems = [
  { to: "/", label: "Início", end: true, icon: icon(<><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></>) },
  { to: "/ideas", label: "Ideias", end: true, icon: icon(<><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></>) },
] as const;

const newIdeaIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>);

// Contexto que o Layout oferece às páginas: abrir o cadastro de ideia (um modal).
export interface LayoutContext {
  openNewIdea: () => void;
}

export function useLayout(): LayoutContext {
  return useOutletContext<LayoutContext>();
}

function navClass({ isActive }: { isActive: boolean }): string {
  return isActive ? "nav-item nav-item--active" : "nav-item";
}

function BrandMark() {
  // Alvo de círculos concêntricos, em referência ao tema visual da empresa.
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className="brand__mark" fill="none">
      <circle cx="16" cy="16" r="14" stroke="#8ccaf6" strokeWidth="2" />
      <circle cx="16" cy="16" r="9" stroke="#4db3f2" strokeWidth="2" />
      <circle cx="16" cy="16" r="4" fill="#ffffff" />
    </svg>
  );
}

function Brand() {
  return (
    <Link to="/" className="brand" aria-label="D+Ideias, início">
      <BrandMark />
      <span className="brand__text">
        <span className="brand__name">
          D<span className="brand__plus">+</span>Ideias
        </span>
        <span className="brand__tagline">
          Melhoria contínua
        </span>
      </span>
    </Link>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Fecha o menu ao trocar de página e ao apertar Esc (no celular ele é uma gaveta).
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="layout">
      <a
        href="#conteudo"
        className="layout__skip-link"
      >
        Ir para o conteúdo
      </a>

      {/* Barra superior: só no celular e no tablet */}
      <header className="layout__topbar">
        <Brand />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
          aria-expanded={open}
          aria-controls="menu-lateral"
          className="layout__icon-button"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="icon icon--menu" fill="none" stroke="currentColor"
               strokeWidth="2" strokeLinecap="round">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </header>

      {open ? (
        <div className="layout__backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
      ) : null}

      {/* Sidebar: fixo no computador, gaveta no celular */}
      <aside
        id="menu-lateral"
        className={`sidebar ${open ? "sidebar--open" : ""}`.trim()}
      >
        <div className="sidebar__header">
          <Brand />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Fechar menu"
            className="sidebar__close"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="icon" fill="none" stroke="currentColor"
                 strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <nav aria-label="Principal" className="sidebar__nav">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
              {item.icon}
              {item.label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setCreating(true);
            }}
            className="nav-item"
          >
            {newIdeaIcon}
            Nova ideia
          </button>
        </nav>

        <p className="sidebar__footer">
          Cadastro de ideias de melhoria
        </p>
      </aside>

      <main id="conteudo" className="layout__main">
        <div className="layout__content">
          <Outlet context={{ openNewIdea: () => setCreating(true) } satisfies LayoutContext} />
        </div>
      </main>

      {creating ? (
        <IdeaFormModal
          title="Nova ideia"
          submitLabel="Cadastrar ideia"
          onSubmit={(input, confirmUid) => createIdea(input, undefined, confirmUid)}
          onSaved={(idea) => {
            setCreating(false);
            navigate(`/ideas/${idea.uid}`, { state: { notice: `Ficha nº ${idea.ideaNumber} cadastrada.` } });
          }}
          onClose={() => setCreating(false)}
        />
      ) : null}
    </div>
  );
}
