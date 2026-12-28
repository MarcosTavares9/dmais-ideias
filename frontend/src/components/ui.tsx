import type { ButtonHTMLAttributes, ReactNode } from "react";

// Peças visuais pequenas e reutilizadas por todas as telas.

type Variant = "primary" | "secondary" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-safety-500 text-steel-900 border-steel-900 hover:bg-safety-300",
  secondary: "bg-white text-steel-900 border-steel-900 hover:bg-steel-100",
  danger: "bg-red-700 text-white border-red-900 hover:bg-red-800",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({ variant = "secondary", className = "", type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center border-2 px-4 py-2 text-sm font-bold uppercase tracking-wider transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...rest}
    />
  );
}

export function Alert({ kind, children }: { kind: "error" | "success" | "info"; children: ReactNode }) {
  const styles = {
    error: "border-red-700 bg-red-50 text-red-900",
    success: "border-emerald-700 bg-emerald-50 text-emerald-900",
    info: "border-steel-400 bg-white text-steel-800",
  }[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`border-l-8 p-4 text-sm ${styles}`}>
      {children}
    </div>
  );
}

export function Loading({ label = "Carregando…" }: { label?: string }) {
  return (
    <p role="status" className="border-2 border-dashed border-steel-200 bg-white p-8 text-center text-steel-600">
      {label}
    </p>
  );
}
