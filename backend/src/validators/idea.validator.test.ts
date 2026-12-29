import { describe, expect, it } from "vitest";
import { HttpError } from "../errors/http-error.js";
import { parseIdeaFilters, parseIdeaInput, parseIdeaUid, parseDeletion, parseStatusChange } from "./idea.validator.js";

const valid = {
  authorRe: "000542",
  improvementArea: "Reposição de ferramentas",
  currentProcess: "Hoje é feita manualmente",
  proposedImprovement: "Usar um painel de sombras",
  expectedBenefit: "Menos tempo parado",
  ideaDate: "2020-12-28",
};

// Executa a função e devolve o HttpError lançado (ou falha se não lançou).
function failure(fn: () => unknown): HttpError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(HttpError);
    return error as HttpError;
  }
  throw new Error("Era esperado um erro de validação.");
}

describe("parseIdeaInput", () => {
  it("aceita uma ficha válida e preserva zeros do RE", () => {
    expect(parseIdeaInput(valid).authorRe).toBe("000542");
  });

  it("apara espaços nas pontas e preserva os internos", () => {
    const result = parseIdeaInput({ ...valid, improvementArea: "  linha 1\n\nlinha 2  " });
    expect(result.improvementArea).toBe("linha 1\n\nlinha 2");
  });

  it.each(["", "   ", "\u00a0\u00a0", "\u200b", "\t\n"])("recusa texto em branco: %j", (blank) => {
    const error = failure(() => parseIdeaInput({ ...valid, expectedBenefit: blank }));
    expect(error.status).toBe(400);
    expect(error.fieldErrors.map((e) => e.field)).toContain("expectedBenefit");
  });

  it.each(["abc", "12a", "1 2", "", "-1", "1.5"])("recusa RE inválido: %j", (re) => {
    expect(failure(() => parseIdeaInput({ ...valid, authorRe: re })).fieldErrors[0]?.field).toBe("authorRe");
  });

  it("limita o RE a 64 dígitos", () => {
    expect(parseIdeaInput({ ...valid, authorRe: "1".repeat(64) }).authorRe).toHaveLength(64);
    expect(() => parseIdeaInput({ ...valid, authorRe: "1".repeat(65) })).toThrow(HttpError);
  });

  it("limita cada descrição a 5.000 caracteres", () => {
    expect(() => parseIdeaInput({ ...valid, currentProcess: "a".repeat(5000) })).not.toThrow();
    expect(() => parseIdeaInput({ ...valid, currentProcess: "a".repeat(5001) })).toThrow(HttpError);
  });

  it.each(["2026-13-45", "2026-02-30", "28/12/2026", "2026-12-28T10:00:00Z", "0000-01-01", "", "infinity"])(
    "recusa data inválida: %j",
    (date) => {
      expect(failure(() => parseIdeaInput({ ...valid, ideaDate: date })).fieldErrors[0]?.field).toBe("ideaDate");
    },
  );

  it("recusa data futura", () => {
    expect(() => parseIdeaInput({ ...valid, ideaDate: "2099-01-01" })).toThrow(HttpError);
  });

  it("recusa campos extras, como uid, status e createdAt", () => {
    for (const extra of [{ uid: "x" }, { status: "deleted" }, { createdAt: "2026-01-01" }, { ideaNumber: 9 }]) {
      expect(() => parseIdeaInput({ ...valid, ...extra })).toThrow(HttpError);
    }
  });

  it.each([null, undefined, "texto", 42, []])("recusa corpo que não é objeto: %j", (body) => {
    expect(() => parseIdeaInput(body)).toThrow(HttpError);
  });

  it("recusa campo ausente ou com tipo errado", () => {
    const { expectedBenefit: _omitted, ...incomplete } = valid;
    expect(() => parseIdeaInput(incomplete)).toThrow(HttpError);
    expect(() => parseIdeaInput({ ...valid, authorRe: 542 })).toThrow(HttpError);
  });
});

describe("parseIdeaUid", () => {
  it("aceita UUID v4 e devolve em minúsculas", () => {
    expect(parseIdeaUid("0EFE4081-D955-4BFC-8A97-C668A2347A39")).toBe("0efe4081-d955-4bfc-8a97-c668a2347a39");
  });

  it.each(["1", "abc", "", undefined, "0efe4081-d955-1bfc-8a97-c668a2347a39", "0efe4081d9554bfc8a97c668a2347a39"])(
    "recusa UID inválido: %j",
    (uid) => {
      expect(failure(() => parseIdeaUid(uid)).status).toBe(400);
    },
  );
});

describe("parseIdeaFilters", () => {
  it("sem filtros devolve apenas as ativas", () => {
    expect(parseIdeaFilters({})).toEqual({ status: "active" });
  });

  it("ignora parâmetros vazios", () => {
    expect(parseIdeaFilters({ authorRe: "", ideaDate: "", ideaNumber: "" })).toEqual({ status: "active" });
  });

  it("combina filtros e converte o número da ideia", () => {
    expect(
      parseIdeaFilters({ authorRe: "000542", ideaDate: "2026-12-28", ideaNumber: "7", status: "rejected" }),
    ).toEqual({
      status: "rejected",
      authorRe: "000542",
      ideaDate: "2026-12-28",
      ideaNumber: 7,
    });
  });

  it("aceita período e um período de um dia só", () => {
    expect(parseIdeaFilters({ dateFrom: "2026-12-01", dateTo: "2026-12-31" })).toMatchObject({
      dateFrom: "2026-12-01",
      dateTo: "2026-12-31",
    });
    expect(() => parseIdeaFilters({ dateFrom: "2026-12-28", dateTo: "2026-12-28" })).not.toThrow();
  });

  it("recusa período invertido", () => {
    expect(
      failure(() => parseIdeaFilters({ dateFrom: "2026-12-31", dateTo: "2026-12-01" })).fieldErrors[0]?.field,
    ).toBe("dateFrom");
  });

  it.each([
    { authorRe: "abc" },
    { authorRe: "1' OR '1'='1" },
    { authorRe: ["1", "2"] },
    { ideaDate: "2026-13-45" },
    { ideaNumber: "0" },
    { ideaNumber: "abc" },
    { ideaNumber: "1234567890" },
    { status: "xyz" },
    { foo: "1" },
  ])("recusa filtro inválido: %j", (query) => {
    expect(failure(() => parseIdeaFilters(query)).status).toBe(400);
  });

  it("preserva o RE digitado (a busca ignora zeros à esquerda no banco)", () => {
    expect(parseIdeaFilters({ authorRe: "000542" }).authorRe).toBe("000542");
    expect(parseIdeaFilters({ authorRe: "542" }).authorRe).toBe("542");
  });

  it("aceita paginação, ordenação e situações combinadas", () => {
    const filters = parseIdeaFilters({
      status: "all",
      page: "2",
      pageSize: "25",
      sort: "authorRe",
      dir: "asc",
      statuses: "approved,rejected",
    });
    expect(filters).toMatchObject({ page: 2, pageSize: 25, sort: "authorRe", dir: "asc" });
    expect(filters.statuses).toEqual(["approved", "rejected"]);
  });

  it.each([
    [{ page: "0" }, "page"],
    [{ page: "1", pageSize: "201" }, "pageSize"],
    [{ page: "1", pageSize: "abc" }, "pageSize"],
    [{ page: "1", sort: "uid" }, "sort"],
    [{ page: "1", dir: "up" }, "dir"],
    [{ status: "all", page: "1", statuses: "approved,xyz" }, "statuses"],
  ])("recusa paginação inválida em português: %j", (query, field) => {
    const error = failure(() => parseIdeaFilters(query));
    expect(error.status).toBe(400);
    expect(error.fieldErrors[0]?.field).toBe(field);
    expect(error.fieldErrors[0]?.message.startsWith(`${field}:`)).toBe(true);
  });

  it.each([
    [{ pageSize: "10" }],
    [{ sort: "status" }],
    [{ status: "all", statuses: "approved" }],
    [{ page: "1", statuses: "approved" }],
  ])("exige page, e status=all com statuses: %j", (query) => {
    expect(failure(() => parseIdeaFilters(query)).status).toBe(400);
  });
});

describe("parseStatusChange", () => {
  it("aceita rejected com motivo e active sem motivo", () => {
    expect(parseStatusChange({ status: "rejected", reason: "  Inviável  " })).toEqual({
      status: "rejected",
      reason: "Inviável",
    });
    expect(parseStatusChange({ status: "active" })).toEqual({ status: "active" });
  });

  it("exige o motivo ao reprovar, informando o campo", () => {
    for (const body of [
      { status: "rejected" },
      { status: "rejected", reason: "   " },
      { status: "rejected", reason: "x".repeat(501) },
    ]) {
      const error = failure(() => parseStatusChange(body));
      expect(error.status).toBe(400);
      expect(error.fieldErrors?.[0]?.field).toBe("reason");
    }
  });

  it.each([
    {},
    { status: "deleted" },
    { status: "xyz" },
    { status: "rejected", reason: "ok", x: 1 },
    { status: "active", reason: "ok" },
    null,
    "rejected",
  ])("recusa %j", (body) => {
    expect(() => parseStatusChange(body)).toThrow(HttpError);
  });
});

describe("parseDeletion", () => {
  it("devolve o motivo sem espaços nas pontas", () => {
    expect(parseDeletion({ reason: "  Ficha lançada por engano " })).toBe("Ficha lançada por engano");
  });
  it.each([
    undefined,
    null,
    {},
    { reason: "" },
    { reason: "\u00a0 " },
    { reason: 5 },
    { reason: "ok", extra: 1 },
    { reason: "x".repeat(501) },
  ])("recusa %j", (body) => {
    expect(() => parseDeletion(body)).toThrow(HttpError);
  });
});
