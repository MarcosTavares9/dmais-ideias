import type { ReactNode } from "react";

interface PageHeadingProps {
  title: string;
  description?: string;
  actions?: ReactNode; // botões ao lado do título
  children?: ReactNode;
}

// Cabeçalho padrão de página. O conteúdo opcional aparece logo abaixo do título.
export default function PageHeading({ title, description, actions, children }: PageHeadingProps) {
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">{title}</h1>
          {description ? <p className="mt-1 max-w-2xl text-steel-600">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children ? <div className="mt-6">{children}</div> : null}
    </section>
  );
}
