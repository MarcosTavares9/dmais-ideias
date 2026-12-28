import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section className="border-l-8 border-safety-500 pl-4">
      <h1 className="font-display text-3xl font-black uppercase tracking-tight sm:text-4xl">
        Página não encontrada
      </h1>
      <p className="mt-1 text-steel-600">O endereço acessado não existe.</p>
      <Link
        to="/ideas"
        className="mt-6 inline-block bg-steel-900 px-5 py-2 text-sm font-bold uppercase tracking-wider text-white hover:bg-steel-800"
      >
        Voltar às ideias
      </Link>
    </section>
  );
}
