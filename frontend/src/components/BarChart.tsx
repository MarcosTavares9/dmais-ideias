import "./BarChart.scss";

export interface BarDatum {
  label: string;
  value: number;
}

interface BarChartProps {
  data: BarDatum[];
  description: string; // texto lido por leitores de tela
  highlightLast?: boolean;
  onSelect?: (index: number) => void; // se informado, cada barra vira um botão
}

// Gráfico de barras feito só com HTML e Tailwind (sem biblioteca). Escala pela maior barra
// e se adapta à largura: no celular os rótulos diminuem.
export default function BarChart({ data, description, highlightLast = true, onSelect }: BarChartProps) {
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <figure className="bar-chart">
      <div role={onSelect ? "group" : "img"} aria-label={description} className="bar-chart__bars">
        {data.map((d, index) => {
          const current = highlightLast && index === data.length - 1;
          const height = d.value === 0 ? 0 : Math.max(4, (d.value / max) * 100);
          const content = (
            <>
              <span className={`bar-chart__value ${d.value === 0 ? "bar-chart__value--zero" : ""}`}>{d.value}</span>
              <div
                style={{ height: `${height}%` }}
                className={`bar-chart__bar ${current ? "bar-chart__bar--current" : ""}`}
              />
            </>
          );
          return onSelect ? (
            <button
              key={`${d.label}-${index}`}
              type="button"
              onClick={() => onSelect(index)}
              aria-label={`${d.label}: ${d.value} ${d.value === 1 ? "ideia" : "ideias"}. Ver detalhes`}
              className="bar-chart__column bar-chart__column--button"
            >
              {content}
            </button>
          ) : (
            <div key={`${d.label}-${index}`} className="bar-chart__column">
              {content}
            </div>
          );
        })}
      </div>
      <div className="bar-chart__labels" aria-hidden="true">
        {data.map((d, index) => (
          <span
            key={`${d.label}-${index}`}
            className={`bar-chart__label ${(data.length - 1 - index) % 2 === 1 ? "bar-chart__label--minor" : ""}`.trim()}
          >
            {d.label}
          </span>
        ))}
      </div>
    </figure>
  );
}
