import "dotenv/config";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import app from "../src/app.js";
import { connectDatabase } from "../src/config/database.js";
import { Event } from "../src/models/event-model.js";
import { seedEvents } from "../src/data/seed-events.js";

let server;
let base;

const DDMMYYYY = /^\d{2}-\d{2}-\d{4}$/;

function gunNumarasi(deger) {
  const [g, a, y] = deger.split("-").map(Number);
  return Date.UTC(y, a - 1, g);
}

async function istek(method, yol, body) {
  const cevap = await fetch(base + yol, {
    method,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const metin = await cevap.text();
  const veri = metin ? JSON.parse(metin) : null;
  return { durum: cevap.status, veri, metin };
}

before(async () => {
  await connectDatabase();
  await Event.deleteMany({});
  await Event.insertMany(seedEvents);
  server = app.listen(0);
  await new Promise((ok) => server.once("listening", ok));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) server.close();
  await Event.deleteMany({});
  await Event.insertMany(seedEvents);
  await mongoose.disconnect();
});

test("health 200", async () => {
  const r = await istek("GET", "/health");
  assert.equal(r.durum, 200);
  assert.equal(r.veri.status, "ok");
});

test("seed: 6 etkinlik, 2 gecmis tarih", () => {
  assert.equal(seedEvents.length, 6);
  const bugun = Date.UTC(2026, 10, 25);
  seedEvents.forEach((e) => assert.match(e.date, DDMMYYYY));
  assert.equal(seedEvents.filter((e) => gunNumarasi(e.date) < bugun).length, 2);
});

test("GET /events tarih sirali ve GG-AA-YYYY", async () => {
  const r = await istek("GET", "/events");
  assert.equal(r.durum, 200);
  assert.equal(r.veri.length, 6);
  r.veri.forEach((e) => assert.match(e.date, DDMMYYYY));
  r.veri.forEach((e, i) => {
    if (i) assert.ok(gunNumarasi(e.date) >= gunNumarasi(r.veri[i - 1].date));
  });
  assert.ok(r.veri[0]._id);
  assert.ok(r.veri[0].createdAt);
});

test("CREATE: gecerli tarih 201 ve ayni bicimde doner", async () => {
  const r = await istek("POST", "/events", {
    title: "Test Etkinligi",
    category: "Atölye",
    date: "20-12-2026",
    capacity: 10,
  });
  assert.equal(r.durum, 201);
  assert.match(String(r.veri._id), /^[a-f0-9]{24}$/);
  assert.equal(r.veri.date, "20-12-2026");
});

test("CREATE: ISO tarih 400", async () => {
  const r = await istek("POST", "/events", {
    title: "ISO Tarih",
    category: "Atölye",
    date: "2026-12-20",
  });
  assert.equal(r.durum, 400);
  assert.equal(typeof r.veri.error.message, "string");
});

test("CREATE: 31-02-2026 400", async () => {
  const r = await istek("POST", "/events", {
    title: "Gecersiz Gun",
    category: "Atölye",
    date: "31-02-2026",
  });
  assert.equal(r.durum, 400);
});

test("GET /events/upcoming: gecmis yok, artan sira", async () => {
  const r = await istek("GET", "/events/upcoming");
  assert.equal(r.durum, 200);
  assert.ok(r.veri.length > 0 && r.veri.length < 7);
  const bugun = Date.UTC(2026, 10, 25);
  r.veri.forEach((e) => assert.ok(gunNumarasi(e.date) >= bugun, e.date));
  r.veri.forEach((e, i) => {
    if (i) assert.ok(gunNumarasi(e.date) >= gunNumarasi(r.veri[i - 1].date));
  });
});

test("GET /events?search=atolye (Turkce karakter)", async () => {
  const r = await istek("GET", "/events?search=" + encodeURIComponent("atölye"));
  assert.equal(r.durum, 200);
  assert.equal(r.veri.length, 2);
  r.veri.forEach((e) => assert.ok(e.title.toLocaleLowerCase("tr").includes("atölye")));
});

test("GET /events?search=atolye&category=Atolye", async () => {
  const r = await istek(
    "GET",
    `/events?search=${encodeURIComponent("atölye")}&category=${encodeURIComponent("Atölye")}`,
  );
  assert.equal(r.durum, 200);
  assert.ok(r.veri.length >= 1);
  r.veri.forEach((e) => assert.equal(e.category, "Atölye"));
});

test("GET /events?search=( 500 degil", async () => {
  const r = await istek("GET", "/events?search=" + encodeURIComponent("("));
  assert.equal(r.durum, 200);
  assert.ok(Array.isArray(r.veri));
});

test("PATCH: capacity 55, diger alanlar korunur", async () => {
  const created = await istek("POST", "/events", {
    title: "Patch Test",
    category: "Atölye",
    date: "20-12-2026",
    capacity: 30,
  });
  const r = await istek("PATCH", `/events/${created.veri._id}`, { capacity: 55 });
  assert.equal(r.durum, 200);
  assert.equal(r.veri.capacity, 55);
  assert.equal(r.veri.title, "Patch Test");
  assert.equal(r.veri.date, "20-12-2026");
});

test("PATCH: title trim", async () => {
  const created = await istek("POST", "/events", {
    title: "Trim Test",
    category: "Atölye",
    date: "21-12-2026",
  });
  const r = await istek("PATCH", `/events/${created.veri._id}`, { title: "  Yeni Baslik  " });
  assert.equal(r.durum, 200);
  assert.equal(r.veri.title, "Yeni Baslik");
});

test("PATCH: tarih guncelleme GG-AA-YYYY doner", async () => {
  const created = await istek("POST", "/events", {
    title: "Tarih Patch",
    category: "Atölye",
    date: "21-12-2026",
  });
  const r = await istek("PATCH", `/events/${created.veri._id}`, { date: "25-12-2026" });
  assert.equal(r.durum, 200);
  assert.equal(r.veri.date, "25-12-2026");
});

test("PATCH: bos body 400", async () => {
  const created = await istek("POST", "/events", {
    title: "Bos Body",
    category: "Atölye",
    date: "22-12-2026",
  });
  const r = await istek("PATCH", `/events/${created.veri._id}`, {});
  assert.equal(r.durum, 400);
  assert.equal(r.veri.error.message, "Body is empty");
});

test("PATCH: gecersiz kategori 400", async () => {
  const created = await istek("POST", "/events", {
    title: "Kategori Test",
    category: "Atölye",
    date: "22-12-2026",
  });
  const r = await istek("PATCH", `/events/${created.veri._id}`, { category: "Parti" });
  assert.equal(r.durum, 400);
});

test("PATCH: _id degistirme 400", async () => {
  const created = await istek("POST", "/events", {
    title: "Id Test",
    category: "Atölye",
    date: "23-12-2026",
  });
  const r = await istek("PATCH", `/events/${created.veri._id}`, { _id: "abc" });
  assert.equal(r.durum, 400);
  assert.equal(r.veri.error.message, "_id cannot be changed");
});

test("PATCH: yanlis tarih 400 (500 degil)", async () => {
  const created = await istek("POST", "/events", {
    title: "Yanlis Tarih",
    category: "Atölye",
    date: "23-12-2026",
  });
  const r = await istek("PATCH", `/events/${created.veri._id}`, { date: "2026-12-25" });
  assert.equal(r.durum, 400);
});

test("PATCH: olmayan id 404", async () => {
  const r = await istek("PATCH", "/events/yok", { capacity: 1 });
  assert.equal(r.durum, 404);
  assert.equal(r.veri.error.message, "Event not found");
});

test("DELETE 204, tekrar 404, liste bir eksik", async () => {
  const once = await istek("GET", "/events");
  const created = await istek("POST", "/events", {
    title: "Silinecek Etkinlik",
    category: "Atölye",
    date: "24-12-2026",
  });
  const id = created.veri._id;
  const sonra = await istek("GET", "/events");
  const sil = await istek("DELETE", `/events/${id}`);
  assert.equal(sil.durum, 204);
  assert.equal(sil.metin, "");
  const tekrar = await istek("DELETE", `/events/${id}`);
  assert.equal(tekrar.durum, 404);
  const tek = await istek("GET", `/events/${id}`);
  assert.equal(tek.durum, 404);
  const son = await istek("GET", "/events");
  assert.equal(son.veri.length, sonra.veri.length - 1);
  assert.equal(son.veri.length, once.veri.length);
});

test("GET /events/yok 404", async () => {
  const r = await istek("GET", "/events/yok");
  assert.equal(r.durum, 404);
  assert.equal(r.veri.error.message, "Event not found");
});
