export interface BarDatum {
  label: string;
  value: number;
}

interface BarChartProps {
  data: BarDatum[];
  description: string; // texto lido por leitores de tela
  highlightLast?: boolean;
}

// Gráfico de barras feito só com HTML e Tailwind (sem biblioteca). Escala pela maior barra
// e se adapta à largura: no celular os rótulos diminuem.
export default function BarChart({ data, description, highlightLast = true }: BarChartProps) {
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <figure>
      <div role="img" aria-label={description} className="flex h-48 items-end gap-1.5 border-b border-steel-200 sm:gap-2">
        {data.map((d, index) => {
          const current = highlightLast && index === data.length - 1;
          const height = d.value === 0 ? 0 : Math.max(4, (d.value / max) * 100);
          return (
            <div key={`${d.label}-${index}`} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center">
              <span className={`mb-1 text-xs font-semibold ${d.value === 0 ? "text-steel-400" : "text-navy-900"}`}>
                {d.value}
              </span>
              <div
                style={{ height: `${height}%` }}
                className={`w-full rounded-t-md transition-all ${current ? "bg-brand-600" : "bg-sky-300"}`}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-1.5 sm:gap-2" aria-hidden="true">
        {data.map((d, index) => (
          <span key={`${d.label}-${index}`} className="min-w-0 flex-1 truncate text-center text-[0.65rem] text-steel-600 sm:text-xs">
            {d.label}
          </span>
        ))}
      </div>
    </figure>
  );
}
