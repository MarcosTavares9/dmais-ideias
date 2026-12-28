import { Link, NavLink, Outlet } from "react-router-dom";

const navItems = [
  { to: "/ideas", label: "Ideias", end: true },
  { to: "/ideas/new", label: "Nova ideia", end: true },
] as const;

function navClass({ isActive }: { isActive: boolean }): string {
  const base =
    "inline-flex items-center px-4 py-2 text-sm font-bold uppercase tracking-wider border-b-4 transition-colors";
  return isActive
    ? `${base} border-safety-500 text-white`
    : `${base} border-transparent text-steel-200 hover:text-white hover:border-steel-400`;
}

function BrandMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      className="h-9 w-9 shrink-0"
    >
      <rect width="32" height="32" rx="3" fill="#ffb400" />
      <path
        d="M16 7v18M7 16h18"
        stroke="#1f2328"
        strokeWidth="5"
        strokeLinecap="square"
      />
    </svg>
  );
}

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-safety-500 focus:px-4 focus:py-2 focus:font-bold focus:text-steel-900"
      >
        Ir para o conteúdo
      </a>

      <header className="bg-steel-900 text-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 pt-4 sm:flex-row sm:items-end sm:justify-between sm:px-6 lg:px-8">
          <Link
            to="/ideas"
            className="flex items-center gap-3 pb-2"
            aria-label="D+Ideias, página inicial"
          >
            <BrandMark />
            <span className="flex flex-col leading-none">
              <span className="font-display text-2xl font-black uppercase tracking-tight">
                D<span className="text-safety-500">+</span>Ideias
              </span>
              <span className="mt-1 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-steel-400">
                Melhoria contínua
              </span>
            </span>
          </Link>

          <nav aria-label="Principal" className="-mx-4 flex overflow-x-auto px-2 sm:mx-0 sm:px-0">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="hazard-stripe h-2" aria-hidden="true" />
      </header>

      <main
        id="conteudo"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
      >
        <Outlet />
      </main>

      <footer className="border-t-4 border-steel-900 bg-steel-100">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-4 text-xs font-semibold uppercase tracking-wider text-steel-600 sm:flex-row sm:justify-between sm:px-6 lg:px-8">
          <span>D+Ideias</span>
          <span>Cadastro de ideias de melhoria</span>
        </div>
      </footer>
    </div>
  );
}
