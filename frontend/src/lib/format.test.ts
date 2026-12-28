import { describe, expect, it } from "vitest";
import { formatDate, todayIso, truncate, onlyDigits, applyYear, yearOptions } from "./format";

describe("formatDate", () => {
  it("converte AAAA-MM-DD para DD/MM/AAAA sem deslocar o dia", () => {
    expect(formatDate("2026-12-28")).toBe("28/12/2026");
    expect(formatDate("2026-01-01")).toBe("01/01/2026");
  });

  it("devolve o texto original quando não é uma data", () => {
    expect(formatDate("abc")).toBe("abc");
  });
});

describe("todayIso", () => {
  it("tem o formato AAAA-MM-DD", () => {
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("truncate", () => {
  it("junta espaços e quebras de linha", () => {
    expect(truncate("a  b\n\nc", 50)).toBe("a b c");
  });

  it("corta com reticências respeitando o limite", () => {
    const result = truncate("x".repeat(100), 10);
    expect(result).toHaveLength(10);
    expect(result.endsWith("…")).toBe(true);
  });

  it("não altera texto curto", () => {
    expect(truncate("curto", 10)).toBe("curto");
  });
});

describe("formatDayMonth e formatMonthShort", () => {
  it("formatam dia/mês e mês/ano curtos", async () => {
    const { formatDayMonth, formatMonthShort } = await import("./format");
    expect(formatDayMonth("2026-12-28")).toBe("28/12");
    expect(formatMonthShort("2026-12-01")).toBe("dez/26");
    expect(formatMonthShort("2026-01-01")).toBe("jan/26");
  });
});

describe("onlyDigits", () => {
  it("descarta letras e símbolos e mantém os zeros à esquerda", () => {
    expect(onlyDigits("00a4-2 b")).toBe("0042");
    expect(onlyDigits("abc")).toBe("");
    expect(onlyDigits("000542")).toBe("000542");
  });
});

describe("applyYear", () => {
  it("sem ano devolve o período como veio", () => {
    expect(applyYear("", "2026-03-01", "")).toEqual({ dateFrom: "2026-03-01", dateTo: "" });
  });

  it("com ano sem período usa o ano inteiro", () => {
    expect(applyYear("2026", "", "")).toEqual({ dateFrom: "2026-01-01", dateTo: "2026-12-31" });
  });

  it("vale o intervalo mais estreito entre o ano e o período", () => {
    expect(applyYear("2026", "2026-03-01", "2026-04-30")).toEqual({ dateFrom: "2026-03-01", dateTo: "2026-04-30" });
    expect(applyYear("2026", "2025-06-01", "2027-02-01")).toEqual({ dateFrom: "2026-01-01", dateTo: "2026-12-31" });
  });
});

describe("yearOptions", () => {
  it("oferece o ano atual e o anterior", () => {
    expect(yearOptions(2, new Date(2026, 11, 28))).toEqual(["2026", "2025"]);
  });
});
