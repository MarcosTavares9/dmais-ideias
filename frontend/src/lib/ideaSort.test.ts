import { describe, expect, it } from "vitest";
import { sortIdeas } from "./ideaSort";
import type { Idea } from "../services/api";

const make = (n: number, re: string, date: string, area: string): Idea =>
  ({ uid: String(n), ideaNumber: n, authorRe: re, ideaDate: date, improvementArea: area, status: "pending" }) as Idea;

const list = [
  make(1, "000010", "2026-08-03", "Banana"),
  make(2, "000002", "2026-12-01", "abacate"),
  make(3, "000002", "2026-10-05", "Cereja"),
];
const ids = (l: Idea[]) => l.map((i) => i.ideaNumber);

describe("sortIdeas", () => {
  it("ordena por número", () => {
    expect(ids(sortIdeas(list, { key: "ideaNumber", dir: "asc" }))).toEqual([1, 2, 3]);
    expect(ids(sortIdeas(list, { key: "ideaNumber", dir: "desc" }))).toEqual([3, 2, 1]);
  });
  it("ordena por data", () => {
    expect(ids(sortIdeas(list, { key: "ideaDate", dir: "asc" }))).toEqual([1, 3, 2]);
  });
  it("ordena RE como número e desempata pelo número da ideia decrescente", () => {
    expect(ids(sortIdeas(list, { key: "authorRe", dir: "asc" }))).toEqual([3, 2, 1]);
  });
  it("ordena texto sem diferenciar maiúsculas", () => {
    expect(ids(sortIdeas(list, { key: "improvementArea", dir: "asc" }))).toEqual([2, 1, 3]);
  });
  it("não altera a lista original", () => {
    sortIdeas(list, { key: "ideaDate", dir: "desc" });
    expect(ids(list)).toEqual([1, 2, 3]);
  });
});
