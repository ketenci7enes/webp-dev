import test from "node:test";
import assert from "node:assert/strict";
import { parseDate, formatDate, todayStart } from "../src/utils/date.js";

test("parseDate GG-AA-YYYY -> UTC Date", () => {
  const d = parseDate("15-10-2026");
  assert.ok(d instanceof Date);
  assert.equal(d.toISOString(), "2026-10-15T00:00:00.000Z");
});

test("parseDate gecersiz gun/ay -> Invalid Date", () => {
  assert.ok(Number.isNaN(parseDate("31-02-2026").getTime()));
  assert.ok(Number.isNaN(parseDate("2026-12-20").getTime()));
  assert.ok(Number.isNaN(parseDate("5-1-2026").getTime()));
});

test("parseDate Date disi degeri oldugu gibi birakir", () => {
  const d = new Date();
  assert.equal(parseDate(d), d);
});

test("formatDate -> GG-AA-YYYY", () => {
  assert.equal(formatDate(new Date(Date.UTC(2026, 9, 5))), "05-10-2026");
});

test("formatDate Date olmayani oldugu gibi birakir", () => {
  assert.equal(formatDate("x"), "x");
});

test("todayStart bugunun UTC basi", () => {
  const t = todayStart();
  const n = new Date();
  assert.equal(t.toISOString(), new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate())).toISOString());
});
