import { describe, expect, it } from "vitest";
import { paginate, pageWindow } from "./pagination";

const list = Array.from({ length: 23 }, (_, i) => i + 1);

describe("paginate", () => {
  it("recorta a primeira página", () => {
    const p = paginate(list, 1, 10);
    expect(p.items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect([p.page, p.totalPages, p.from, p.to]).toEqual([1, 3, 1, 10]);
  });

  it("a última página pode ter menos itens", () => {
    const p = paginate(list, 3, 10);
    expect(p.items).toEqual([21, 22, 23]);
    expect([p.from, p.to]).toEqual([21, 23]);
  });

  it("ajusta página fora do limite", () => {
    expect(paginate(list, 99, 10).page).toBe(3);
    expect(paginate(list, 0, 10).page).toBe(1);
    expect(paginate(list, Number.NaN, 10).page).toBe(1);
  });

  it("lista vazia tem uma página vazia", () => {
    const p = paginate([], 1, 10);
    expect([p.items.length, p.totalPages, p.from, p.to]).toEqual([0, 1, 0, 0]);
  });
});

describe("pageWindow", () => {
  it("começa em 1 2 3", () => {
    expect(pageWindow(1, 6)).toEqual([1, 2, 3]);
    expect(pageWindow(2, 6)).toEqual([1, 2, 3]);
  });

  it("anda junto com a página atual", () => {
    expect(pageWindow(3, 6)).toEqual([2, 3, 4]);
    expect(pageWindow(5, 6)).toEqual([4, 5, 6]);
  });

  it("termina no último número", () => {
    expect(pageWindow(6, 6)).toEqual([4, 5, 6]);
  });

  it("com poucas páginas mostra só as que existem", () => {
    expect(pageWindow(1, 2)).toEqual([1, 2]);
    expect(pageWindow(1, 1)).toEqual([1]);
  });
});
