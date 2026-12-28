import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";

// Peças visuais pequenas e reutilizadas por todas as telas.

type Variant = "primary" | "secondary" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-brand-600 text-white border-brand-600 hover:bg-brand-700",
  secondary: "bg-white text-navy-900 border-steel-200 hover:bg-steel-100",
  danger: "bg-red-600 text-white border-red-600 hover:bg-red-700",
};

const BASE =
  "inline-flex items-center justify-center rounded-md border px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({ variant = "secondary", className = "", type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={`${BASE} ${VARIANTS[variant]} ${className}`} {...rest} />;
}

// Link com a aparência de botão.
export function ButtonLink({ variant = "secondary", className = "", ...rest }: LinkProps & { variant?: Variant }) {
  return <Link className={`${BASE} ${VARIANTS[variant]} ${className}`} {...rest} />;
}

export function Alert({ kind, children }: { kind: "error" | "success" | "info"; children: ReactNode }) {
  const styles = {
    error: "border-red-300 bg-red-50 text-red-900",
    success: "border-emerald-300 bg-emerald-50 text-emerald-900",
    info: "border-brand-100 bg-brand-50 text-navy-900",
  }[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`rounded-md border p-4 text-sm ${styles}`}>
      {children}
    </div>
  );
}

export function Loading({ label = "Carregando…" }: { label?: string }) {
  return (
    <p role="status" className="rounded-lg border border-dashed border-steel-200 bg-white p-8 text-center text-steel-600">
      {label}
    </p>
  );
}

// Caixa branca padrão.
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-steel-100 bg-white p-5 shadow-sm ${className}`}>{children}</div>;
}
