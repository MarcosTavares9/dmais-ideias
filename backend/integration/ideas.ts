import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import type { AddressInfo } from "node:net";

// O teste exige um banco de teste vazio e nunca usa a URL normal da aplicação.
const url = new URL(process.env.TEST_DATABASE_URL ?? "about:blank");
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.pathname !== "/ideias_test" || url.search) {
  throw new Error("TEST_DATABASE_URL deve apontar para o banco local vazio ideias_test.");
}
process.env.DATABASE_URL = url.href;
delete process.env.STATIC_DIR;
const { pool } = await import("../src/database/pool.js");
const { createApp } = await import("../src/app.js");
const server = createApp().listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/ideas";

before(async () => {
  const existing = await pool.query("SELECT to_regclass('ideas') AS table_name");
  assert.equal(existing.rows[0].table_name, null, "Use um banco descartável novo");
  await pool.query(await readFile(new URL("../../database/schema.sql", import.meta.url), "utf8"));
});

after(async () => {
  server.close();
  await pool.end();
});

const input = {
  authorRe: "542",
  ideaDate: "2025-01-15",
  improvementArea: "Conferência",
  currentProcess: "Papel",
  proposedImprovement: "Leitor",
  expectedBenefit: "Menos erros",
};

async function call(method: string, path: string, body?: object, confirm?: string) {
  const response = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(confirm ? { "X-Confirm-Existing-Uid": confirm } : {}) },
    body: JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

test("RE normalizado e confirmação concorrente admitem uma inserção por rodada", async () => {
  const batch = (confirm?: string) =>
    Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        call("POST", "", { ...input, authorRe: "0".repeat(i) + input.authorRe }, confirm),
      ),
    );
  const initial = await batch();
  assert.equal(initial.filter((r) => r.status === 201).length, 1);
  assert.equal(initial.filter((r) => r.status === 409).length, 7);
  const uid = initial.find((r) => r.status === 201)?.data.uid;
  const confirmed = await batch(uid);
  assert.equal(confirmed.filter((r) => r.status === 201).length, 1);
  assert.equal(confirmed.filter((r) => r.status === 409).length, 7);
});

test("duas decisões concorrentes geram uma única transição e preservam o histórico", async () => {
  const { data } = await call("POST", "", { ...input, authorRe: "840" });
  const path = "/" + data.uid;
  assert.equal((await call("PATCH", path, { status: "approved" })).status, 409);
  assert.equal((await call("PATCH", path, { status: "in_review" })).status, 200);
  const results = await Promise.all([
    call("PATCH", path, { status: "approved" }),
    call("PATCH", path, { status: "rejected", reason: "Custo" }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await call("GET", path)).data.history.length, 3);
  assert.equal((await call("PATCH", path, { status: "in_review" })).status, 200);
  assert.equal((await call("DELETE", path, { reason: "Duplicata" })).status, 200);
  assert.equal((await call("PATCH", path, { status: "pending" })).data.status, "pending");
});

const make = async (authorRe: string, ideaDate = "2025-02-10") =>
  (await call("POST", "", { ...input, authorRe, ideaDate })).data;

test("as transições de situação seguem a matriz e registram o histórico", async () => {
  const idea = await make("9001");
  const path = "/" + idea.uid;
  assert.equal(idea.status, "pending");
  assert.equal((await call("PATCH", path, { status: "approved" })).status, 409);
  assert.equal((await call("PATCH", path, { status: "rejected", reason: "Custo" })).status, 409);
  assert.equal((await call("PATCH", path, { status: "in_review" })).data.status, "in_review");
  assert.equal((await call("PATCH", path, { status: "rejected" })).status, 400);
  const rejected = await call("PATCH", path, { status: "rejected", reason: "Custo alto" });
  assert.equal(rejected.data.statusReason, "Custo alto");
  assert.equal((await call("PUT", path, { ...input, authorRe: "9001" })).status, 409);
  assert.equal((await call("PATCH", path, { status: "approved" })).status, 409);
  assert.equal((await call("DELETE", path, { reason: "Erro" })).status, 409);
  const reopened = await call("PATCH", path, { status: "in_review" });
  assert.equal(reopened.data.statusReason, null);
  assert.equal((await call("PATCH", path, { status: "approved" })).data.status, "approved");
  const history = (await call("GET", path)).data.history;
  assert.deepEqual(
    history.map((event: { newStatus: string }) => event.newStatus),
    ["approved", "in_review", "rejected", "in_review", "pending"],
  );
  assert.equal(history.at(-1).previousStatus, null);
  assert.equal(history[2].reason, "Custo alto");
});

test("ficha repetida pede confirmação válida uma única vez, também na edição", async () => {
  const first = await make("9002");
  const again = await call("POST", "", { ...input, authorRe: "9002", ideaDate: "2025-02-10" });
  assert.equal(again.status, 409);
  assert.equal(again.data.code, "IDEA_ALREADY_REGISTERED");
  assert.equal(again.data.existingUid, first.uid);
  const second = await call("POST", "", { ...input, authorRe: "9002", ideaDate: "2025-02-10" }, first.uid);
  assert.equal(second.status, 201);
  const stale = await call("POST", "", { ...input, authorRe: "9002", ideaDate: "2025-02-10" }, first.uid);
  assert.equal(stale.status, 409);
  const other = await make("9003", "2025-03-01");
  const move = { ...input, authorRe: "9002", ideaDate: "2025-02-10" };
  assert.equal((await call("PUT", "/" + other.uid, move)).status, 409);
  assert.equal((await call("PUT", "/" + other.uid, move, second.data.uid)).status, 200);
});

test("a exclusão lógica exige motivo e preserva o número, e a restauração confere duplicidade", async () => {
  const idea = await make("9004");
  const path = "/" + idea.uid;
  assert.equal((await call("DELETE", path, {})).status, 400);
  assert.equal((await call("DELETE", path, { reason: "Duplicata" })).data.status, "deleted");
  assert.equal((await call("GET", "?authorRe=9004")).data.length, 0);
  assert.equal((await call("GET", "?authorRe=9004&status=deleted")).data.length, 1);
  const replacement = await make("9004");
  assert.ok(replacement.ideaNumber > idea.ideaNumber);
  assert.equal((await call("PATCH", path, { status: "pending" })).status, 409);
  const restored = await call("PATCH", path, { status: "pending" }, replacement.uid);
  assert.equal(restored.data.status, "pending");
  assert.equal(restored.data.statusReason, null);
  assert.equal(restored.data.ideaNumber, idea.ideaNumber);
});

test("cadastros simultâneos de autores diferentes recebem números distintos", async () => {
  const created = await Promise.all(Array.from({ length: 10 }, (_, i) => make(String(9100 + i))));
  const numbers = created.map((idea: { ideaNumber: number }) => idea.ideaNumber);
  assert.equal(new Set(numbers).size, 10);
});

test("a paginação, a ordenação e as situações são resolvidas no servidor", async () => {
  const ideas = [];
  for (let i = 0; i < 12; i++) ideas.push(await make(String(7700 + i), "2025-04-01"));
  for (const idea of ideas.slice(0, 3)) {
    await call("PATCH", "/" + idea.uid, { status: "in_review" });
    await call("PATCH", "/" + idea.uid, { status: "approved" });
  }
  await call("DELETE", "/" + ideas[11].uid, { reason: "Erro" });

  const first = await call("GET", "?status=all&authorRe=77&page=1&pageSize=5&sort=authorRe&dir=asc");
  assert.equal(first.status, 200);
  assert.equal(first.data.total, 12);
  assert.deepEqual(first.data.counts, { pending: 8, in_review: 0, approved: 3, rejected: 0, deleted: 1 });
  assert.deepEqual(
    first.data.items.map((idea: { authorRe: string }) => idea.authorRe),
    ["7700", "7701", "7702", "7703", "7704"],
  );
  const last = await call("GET", "?status=all&authorRe=77&page=3&pageSize=5&sort=authorRe&dir=asc");
  assert.equal(last.data.items.length, 2);
  const descending = await call("GET", "?status=all&authorRe=77&page=1&pageSize=2&sort=authorRe&dir=desc");
  assert.deepEqual(
    descending.data.items.map((idea: { authorRe: string }) => idea.authorRe),
    ["7711", "7710"],
  );
  const approved = await call("GET", "?status=all&authorRe=77&page=1&pageSize=10&statuses=approved");
  assert.equal(approved.data.total, 3);
  assert.equal(approved.data.counts.pending, 8, "as contagens ignoram a seleção de situações");
  assert.equal((await call("GET", "?pageSize=5")).status, 400);
});

test("o resumo do ano concorda com a lista", async () => {
  const query = "?year=2025&dateFrom=2025-01-01&dateTo=2025-12-31";
  const summary = (await call("GET", "/summary" + query)).data;
  const list = (await call("GET", "?status=all&page=1&pageSize=1&dateFrom=2025-01-01&dateTo=2025-12-31")).data;
  const { deleted: _deleted, ...active } = list.counts;
  assert.deepEqual(summary.counts, active);
  assert.equal(
    summary.totalActive,
    Object.values(active).reduce((sum, n) => sum + Number(n), 0),
  );
  assert.deepEqual(summary.years, [2025]);
});
