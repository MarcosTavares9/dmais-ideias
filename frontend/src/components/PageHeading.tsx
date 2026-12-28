import type { ReactNode } from "react";

interface PageHeadingProps {
  title: string;
  description?: string;
  children?: ReactNode;
}

// Cabeçalho padrão de página. O conteúdo opcional aparece logo abaixo do título.
export default function PageHeading({ title, description, children }: PageHeadingProps) {
  return (
    <section>
      <div className="border-l-8 border-safety-500 pl-4">
        <h1 className="font-display text-3xl font-black uppercase tracking-tight text-steel-900 sm:text-4xl">
          {title}
        </h1>
        {description ? <p className="mt-1 max-w-2xl text-steel-600">{description}</p> : null}
      </div>
      {children ? <div className="mt-8">{children}</div> : null}
    </section>
  );
}
