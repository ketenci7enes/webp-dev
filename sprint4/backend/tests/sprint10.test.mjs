import "dotenv/config";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

// Testler yalnızca YEREL veritabanında çalışır; Atlas verisine dokunmaz.
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI ??
  "mongodb://127.0.0.1:27017/kampus_sprint10_test";
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)/.test(process.env.MONGODB_URI)) {
  throw new Error("Testler yalnızca yerel MongoDB ile çalıştırılabilir");
}
process.env.JWT_SECRET ??= randomBytes(32).toString("hex");
process.env.JWT_EXPIRES_IN ??= "1h";

const { default: app } = await import("../src/app.js");
const { connectDatabase } = await import("../src/config/database.js");
const { User } = await import("../src/models/user-model.js");
const { Event } = await import("../src/models/event-model.js");

let server;
let base;

async function istek(method, yol, { body, token, headers = {} } = {}) {
  const h = { ...headers };
  if (body !== undefined) h["Content-Type"] = "application/json";
  if (token !== undefined) h.Authorization = `Bearer ${token}`;
  const cevap = await fetch(base + yol, {
    method,
    headers: h,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const metin = await cevap.text();
  const veri = metin ? JSON.parse(metin) : null;
  return { durum: cevap.status, veri, metin };
}

async function kayit(email, name = "Test Kullanıcı") {
  return istek("POST", "/auth/register", {
    body: { name, email, password: "gizli123" },
  });
}

async function giris(email, password = "gizli123") {
  return istek("POST", "/auth/login", { body: { email, password } });
}

let a; // { id, token, email }
let b; // { id, token, email }

before(async () => {
  await connectDatabase();
  await User.deleteMany({});
  await Event.deleteMany({});
  server = app.listen(0);
  await new Promise((ok) => server.once("listening", ok));
  base = `http://127.0.0.1:${server.address().port}`;

  const ra = await kayit("a@ornek.com", "Ayşe");
  const rb = await kayit("b@ornek.com", "Burak");
  const ga = await giris("a@ornek.com");
  const gb = await giris("b@ornek.com");
  a = { id: ra.veri._id, token: ga.veri.token, email: "a@ornek.com" };
  b = { id: rb.veri._id, token: gb.veri.token, email: "b@ornek.com" };
});

after(async () => {
  if (server) await new Promise((ok) => server.close(ok));
  await User.deleteMany({});
  await Event.deleteMany({});
  await mongoose.disconnect();
});

// --- Auth ---

test("POST /auth/register 201, passwordHash ve __v yok", async () => {
  const r = await kayit("Yeni.Kullanici@Ornek.COM", "Yeni");
  assert.equal(r.durum, 201);
  assert.ok(r.veri._id);
  assert.equal(r.veri.name, "Yeni");
  assert.equal(r.veri.email, "yeni.kullanici@ornek.com");
  assert.equal("passwordHash" in r.veri, false);
  assert.equal("__v" in r.veri, false);
});

test("POST /auth/register aynı e-posta (farklı büyük harf) 409", async () => {
  const r = await kayit("A@ORNEK.COM");
  assert.equal(r.durum, 409);
  assert.equal(typeof r.veri.error.message, "string");
});

test("POST /auth/register eksik alan 400", async () => {
  const r = await istek("POST", "/auth/register", {
    body: { email: "eksik@ornek.com" },
  });
  assert.equal(r.durum, 400);
  assert.equal(typeof r.veri.error.message, "string");
});

test("POST /auth/register kısa parola 400", async () => {
  const r = await istek("POST", "/auth/register", {
    body: { name: "Kısa", email: "kisa@ornek.com", password: "12345" },
  });
  assert.equal(r.durum, 400);
  assert.equal(typeof r.veri.error.message, "string");
});

test("Parola veritabanında bcrypt hash olarak duruyor", async () => {
  const user = await User.findOne({ email: "a@ornek.com" });
  assert.ok(user);
  assert.notEqual(user.passwordHash, "gizli123");
  assert.match(user.passwordHash, /^\$2[aby]\$/);
  assert.equal(await bcrypt.compare("gizli123", user.passwordHash), true);
});

test("POST /auth/login 200, token + user, passwordHash yok", async () => {
  const r = await giris("a@ornek.com");
  assert.equal(r.durum, 200);
  assert.equal(typeof r.veri.token, "string");
  assert.equal(r.veri.user._id, a.id);
  assert.equal(r.veri.user.email, "a@ornek.com");
  assert.equal("passwordHash" in r.veri.user, false);
  assert.equal("__v" in r.veri.user, false);
});

test("Login: yanlış parola ve olmayan e-posta aynı 401 mesajı", async () => {
  const yanlis = await giris("a@ornek.com", "yanlis-parola");
  const yok = await giris("olmayan@ornek.com");
  assert.equal(yanlis.durum, 401);
  assert.equal(yok.durum, 401);
  assert.equal(yanlis.veri.error.message, yok.veri.error.message);
});

test("Token payload'ında yalnızca sub (+iat/exp) var", () => {
  const payload = JSON.parse(
    Buffer.from(a.token.split(".")[1], "base64url").toString("utf8"),
  );
  assert.equal(payload.sub, a.id);
  const izinli = ["sub", "iat", "exp"];
  Object.keys(payload).forEach((k) => assert.ok(izinli.includes(k), k));
});

test("GET /auth/me bozuk sub 401", async () => {
  const token = jwt.sign({ sub: "gecersiz-id" }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });
  const r = await istek("GET", "/auth/me", { token });
  assert.equal(r.durum, 401);
});

test("GET /auth/me 200 token sahibini döndürür", async () => {
  const r = await istek("GET", "/auth/me", { token: a.token });
  assert.equal(r.durum, 200);
  assert.equal(r.veri._id, a.id);
  assert.equal("passwordHash" in r.veri, false);
});

test("GET /auth/me: token yok / bozuk / Bearer'sız / başka secret / süresi dolmuş → 401", async () => {
  const yok = await istek("GET", "/auth/me");
  const bozuk = await istek("GET", "/auth/me", { token: a.token.slice(0, -1) + "x" });
  const bearersiz = await istek("GET", "/auth/me", {
    headers: { Authorization: a.token },
  });
  const baskaSecret = jwt.sign({ sub: a.id }, randomBytes(32).toString("hex"), {
    expiresIn: "1h",
  });
  const baska = await istek("GET", "/auth/me", { token: baskaSecret });
  const suresi = jwt.sign({ sub: a.id }, process.env.JWT_SECRET, {
    expiresIn: "-10s",
  });
  const dolmus = await istek("GET", "/auth/me", { token: suresi });

  [yok, bozuk, bearersiz, baska, dolmus].forEach((r) => {
    assert.equal(r.durum, 401);
    assert.equal(typeof r.veri.error.message, "string");
  });
});

// --- Etkinlik sahipliği ---

test("POST /events token'sız 401", async () => {
  const r = await istek("POST", "/events", {
    body: { title: "Tokensiz", category: "Atölye", date: "20-12-2026" },
  });
  assert.equal(r.durum, 401);
});

test("POST /events owner token'dan gelir, body'deki owner yok sayılır", async () => {
  const r = await istek("POST", "/events", {
    token: a.token,
    body: {
      title: "A Etkinliği",
      category: "Atölye",
      date: "20-12-2026",
      capacity: 10,
      owner: b.id, // sahte owner
    },
  });
  assert.equal(r.durum, 201);
  assert.equal(String(r.veri.owner), a.id);
});

test("PATCH /events/:id owner değiştirilemez (400)", async () => {
  const created = await istek("POST", "/events", {
    token: a.token,
    body: { title: "Owner Test", category: "Atölye", date: "21-12-2026" },
  });
  const r = await istek("PATCH", `/events/${created.veri._id}`, {
    token: a.token,
    body: { owner: b.id },
  });
  assert.equal(r.durum, 400);
  assert.match(r.veri.error.message, /owner/);
});

test("GET rotaları token istemiyor; liste owner içeriyor", async () => {
  const r = await istek("GET", "/events");
  assert.equal(r.durum, 200);
  assert.ok(r.veri.length > 0);
  r.veri.forEach((e) => assert.ok(e.owner));
  r.veri.forEach((e) => assert.equal("__v" in e, false));
});

test("B, A'nın etkinliğini değiştiremez/silemez → 403", async () => {
  const created = await istek("POST", "/events", {
    token: a.token,
    body: { title: "A'nın Etkinliği", category: "Atölye", date: "22-12-2026" },
  });
  const id = created.veri._id;

  const patch = await istek("PATCH", `/events/${id}`, {
    token: b.token,
    body: { capacity: 99 },
  });
  assert.equal(patch.durum, 403);

  const del = await istek("DELETE", `/events/${id}`, { token: b.token });
  assert.equal(del.durum, 403);

  const hala = await istek("GET", `/events/${id}`);
  assert.equal(hala.durum, 200);
  assert.equal(hala.veri.title, "A'nın Etkinliği");
});

test("A kendi etkinliğini güncelleyebilir (200) ve silebilir (204)", async () => {
  const created = await istek("POST", "/events", {
    token: a.token,
    body: {
      title: "Kendi Etkinliğim",
      category: "Atölye",
      date: "23-12-2026",
      capacity: 5,
    },
  });
  const id = created.veri._id;

  const patch = await istek("PATCH", `/events/${id}`, {
    token: a.token,
    body: { capacity: 55 },
  });
  assert.equal(patch.durum, 200);
  assert.equal(patch.veri.capacity, 55);
  assert.equal(patch.veri.date, "23-12-2026");

  const del = await istek("DELETE", `/events/${id}`, { token: a.token });
  assert.equal(del.durum, 204);

  const tekrar = await istek("GET", `/events/${id}`);
  assert.equal(tekrar.durum, 404);
});

test("Olmayan etkinlik için 404 (403 değil)", async () => {
  const id = new mongoose.Types.ObjectId().toString();
  const patch = await istek("PATCH", `/events/${id}`, {
    token: b.token,
    body: { capacity: 1 },
  });
  assert.equal(patch.durum, 404);
  const del = await istek("DELETE", `/events/${id}`, { token: b.token });
  assert.equal(del.durum, 404);
});

test("GET /events/:id token'sız 200", async () => {
  const created = await istek("POST", "/events", {
    token: a.token,
    body: { title: "Herkese Açık", category: "Atölye", date: "24-12-2026" },
  });
  const r = await istek("GET", `/events/${created.veri._id}`);
  assert.equal(r.durum, 200);
  assert.equal(r.veri.title, "Herkese Açık");
});
