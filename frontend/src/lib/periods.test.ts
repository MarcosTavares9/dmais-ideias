import { describe, expect, it } from "vitest";
import { addDays, daysOfWeek, mondayOf, monthRange, weeksOfMonth } from "./periods";

describe("periods", () => {
  it("acha a segunda-feira da semana", () => {
    expect(mondayOf("2026-12-28")).toBe("2026-12-28"); // segunda
    expect(mondayOf("2026-12-27")).toBe("2026-12-21"); // domingo
    expect(mondayOf("2026-08-01")).toBe("2026-07-27"); // sábado
  });
  it("soma dias passando de mês e de ano", () => {
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  });
  it("devolve o primeiro e o último dia do mês", () => {
    expect(monthRange("2026-02-01")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthRange("2026-12-01")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });
  it("agosto de 2026 tem 6 semanas, cortadas nas pontas, e conta só dentro do mês", () => {
    const weeks = weeksOfMonth("2026-08-01", ["2026-08-03", "2026-08-04", "2026-08-31", "2026-07-30"]);
    expect(weeks).toHaveLength(6);
    expect(weeks[0]).toMatchObject({ label: "01/08–02/08", total: 0 });
    expect(weeks[1]).toMatchObject({ start: "2026-08-03", label: "03/08–09/08", total: 2 });
    expect(weeks[5]).toMatchObject({ label: "31/08–31/08", total: 1 });
  });
  it("mostra os 7 dias da semana", () => {
    const days = daysOfWeek("2026-08-03", ["2026-08-04", "2026-08-04", "2026-08-07"]);
    expect(days.map((d) => d.total)).toEqual([0, 2, 0, 0, 1, 0, 0]);
    expect(days[0]?.label).toBe("seg 03");
    expect(days[6]?.label).toBe("dom 09");
  });
});

import { monthsOfYear, rankAuthors, yearsOf } from "./periods";

describe("periods: ano e ranking", () => {
  it("mostra os 12 meses do ano", () => {
    const months = monthsOfYear("2026-01-01", ["2026-02-10", "2026-02-11", "2025-12-31"]);
    expect(months).toHaveLength(12);
    expect(months[1]).toMatchObject({ label: "fev", total: 2 });
  });
  it("lista os anos sem buracos até o atual", () => {
    expect(yearsOf(["2024-05-01", "2026-01-01"], 2026).map((y) => [y.label, y.total])).toEqual([
      ["2024", 1],
      ["2025", 0],
      ["2026", 1],
    ]);
    expect(yearsOf([], 2026).map((y) => y.label)).toEqual(["2026"]);
  });
  it("ranqueia por total e desempata pelo RE", () => {
    expect(rankAuthors(["b", "a", "b", "c", "a", "d"], 3)).toEqual([
      { authorRe: "a", total: 2 },
      { authorRe: "b", total: 2 },
      { authorRe: "c", total: 1 },
    ]);
  });
});
