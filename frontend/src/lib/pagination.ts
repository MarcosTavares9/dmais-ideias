export const PAGE_SIZE = 10;
export const PAGE_SIZES = [10, 15, 25, 50, 100, 200] as const;

export interface Page<T> {
  items: T[];
  page: number; // página atual, a partir de 1 (já ajustada ao limite)
  totalPages: number;
  from: number; // posição do primeiro item mostrado (0 se vazio)
  to: number; // posição do último item mostrado
}

// Recorta uma página de uma lista. Página fora do limite é ajustada para a mais próxima.
export function paginate<T>(list: readonly T[], page: number, size: number = PAGE_SIZE): Page<T> {
  const totalPages = Math.max(1, Math.ceil(list.length / size));
  const current = Math.min(Math.max(1, Math.trunc(page) || 1), totalPages);
  const start = (current - 1) * size;
  const items = list.slice(start, start + size);
  return {
    items,
    page: current,
    totalPages,
    from: items.length === 0 ? 0 : start + 1,
    to: start + items.length,
  };
}

// Números de página a mostrar: até 3, em volta da página atual (1 2 3, depois 3 4 5 ... até o último).
export function pageWindow(current: number, totalPages: number, size = 3): number[] {
  const count = Math.min(size, totalPages);
  let first = current - Math.floor(count / 2);
  first = Math.max(1, Math.min(first, totalPages - count + 1));
  return Array.from({ length: count }, (_, i) => first + i);
}
