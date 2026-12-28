import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { createIdea } from "../services/api";
import IdeaFormModal from "./IdeaFormModal";

// Ícones simples em SVG (sem biblioteca), herdam a cor do texto.
const icon = (path: ReactNode) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor"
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
  const base = "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold transition-colors";
  return isActive
    ? `${base} bg-brand-600 text-white shadow-sm`
    : `${base} text-sky-300 hover:bg-navy-800 hover:text-white`;
}

function BrandMark() {
  // Alvo de círculos concêntricos, em referência ao tema visual da empresa.
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className="h-9 w-9 shrink-0" fill="none">
      <circle cx="16" cy="16" r="14" stroke="#8ccaf6" strokeWidth="2" />
      <circle cx="16" cy="16" r="9" stroke="#4db3f2" strokeWidth="2" />
      <circle cx="16" cy="16" r="4" fill="#ffffff" />
    </svg>
  );
}

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-3" aria-label="D+Ideias, início">
      <BrandMark />
      <span className="flex flex-col leading-none">
        <span className="text-xl font-extrabold tracking-tight text-white">
          D<span className="text-sky-400">+</span>Ideias
        </span>
        <span className="mt-1 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-sky-300">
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
    <div className="min-h-screen lg:flex">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:font-bold"
      >
        Ir para o conteúdo
      </a>

      {/* Barra superior: só no celular e no tablet */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-navy-900 px-4 py-3 text-white lg:hidden">
        <Brand />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
          aria-expanded={open}
          aria-controls="menu-lateral"
          className="rounded-md p-2 hover:bg-navy-800"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor"
               strokeWidth="2" strokeLinecap="round">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </header>

      {open ? (
        <div className="fixed inset-0 z-40 bg-navy-950/60 lg:hidden" onClick={() => setOpen(false)} aria-hidden="true" />
      ) : null}

      {/* Sidebar: fixo no computador, gaveta no celular */}
      <aside
        id="menu-lateral"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-navy-900 transition-transform duration-200 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-6">
          <Brand />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Fechar menu"
            className="rounded-md p-1.5 text-sky-300 hover:bg-navy-800 lg:hidden"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor"
                 strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <nav aria-label="Principal" className="flex-1 space-y-1 px-3">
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
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold text-sky-300 transition-colors hover:bg-navy-800 hover:text-white"
          >
            {newIdeaIcon}
            Nova ideia
          </button>
        </nav>

        <p className="border-t border-navy-800 px-5 py-4 text-xs text-sky-300/80">
          Cadastro de ideias de melhoria
        </p>
      </aside>

      <main id="conteudo" className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:ml-64 lg:px-10 lg:py-10">
        <div className="mx-auto w-full max-w-6xl">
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
