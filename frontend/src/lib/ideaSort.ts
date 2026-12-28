import type { Idea } from "../services/api";

export type SortKey = "ideaNumber" | "authorRe" | "improvementArea" | "ideaDate" | "status";
export type SortDir = "asc" | "desc";
export interface Sort {
  key: SortKey;
  dir: SortDir;
}

// Padrão: pelo número, da ideia mais recente (maior número) para a mais antiga (1).
export const DEFAULT_SORT: Sort = { key: "ideaNumber", dir: "desc" };

export const SORT_LABELS: Record<SortKey, string> = {
  ideaNumber: "Número da ideia",
  authorRe: "RE",
  improvementArea: "O que pode ser melhorado",
  ideaDate: "Data da ficha",
  status: "Situação",
};

const collator = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

function compare(a: Idea, b: Idea, key: SortKey): number {
  switch (key) {
    case "ideaNumber":
      return a.ideaNumber - b.ideaNumber;
    case "ideaDate":
      return a.ideaDate.localeCompare(b.ideaDate); // AAAA-MM-DD ordena como texto
    case "authorRe":
      return collator.compare(a.authorRe, b.authorRe); // numeric: 2 vem antes de 10
    case "improvementArea":
      return collator.compare(a.improvementArea, b.improvementArea);
    case "status":
      return a.status.localeCompare(b.status);
  }
}

// Devolve uma cópia ordenada. Em empate, desempata pelo número da ideia (sempre decrescente),
// para a ordem ficar estável e previsível.
export function sortIdeas(ideas: Idea[], sort: Sort): Idea[] {
  const sign = sort.dir === "asc" ? 1 : -1;
  return [...ideas].sort((a, b) => compare(a, b, sort.key) * sign || b.ideaNumber - a.ideaNumber);
}
