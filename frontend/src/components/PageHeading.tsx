import type { ReactNode } from "react";
import "./PageHeading.scss";

interface PageHeadingProps {
  title: string;
  description?: string;
  actions?: ReactNode; // botões ao lado do título
  children?: ReactNode;
}

// Cabeçalho padrão de página. O conteúdo opcional aparece logo abaixo do título.
export default function PageHeading({ title, description, actions, children }: PageHeadingProps) {
  return (
    <section className="page-heading">
      <div className="page-heading__top">
        <div>
          <h1 className="page-heading__title">{title}</h1>
          {description ? <p className="page-heading__description">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children ? <div className="page-heading__content">{children}</div> : null}
    </section>
  );
}
