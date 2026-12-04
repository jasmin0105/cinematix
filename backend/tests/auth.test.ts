import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import express from "express";
import cookieParser from "cookie-parser";
import type pg from "pg";
import { createApp } from "../src/app.js";
import { requireAuth, requireRole } from "../src/auth/middleware.js";
import { freshDb } from "./helpers.js";

let pool: pg.Pool;
let app: ReturnType<typeof createApp>;
beforeAll(async () => { pool = await freshDb(); app = createApp(pool); });
afterAll(async () => pool.end());

const creds = { email: "Anna@Example.com", password: "password123" };

describe("регистрация", () => {
  it("создаёт пользователя с ролью CUSTOMER и не возвращает хеш", async () => {
    const res = await request(app).post("/api/auth/register").send(creds);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: creds.email, role: "CUSTOMER" });
    expect(JSON.stringify(res.body)).not.toContain("argon2");
    const row = (await pool.query("SELECT password_hash FROM users")).rows[0];
    expect(row.password_hash.startsWith("$argon2id$")).toBe(true);
  });

  it("повтор email (в другом регистре) даёт 409 EMAIL_TAKEN", async () => {
    const res = await request(app).post("/api/auth/register").send({ ...creds, email: "anna@example.com" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });

  it("короткий пароль и плохой email дают 400 VALIDATION_ERROR", async () => {
    const res = await request(app).post("/api/auth/register").send({ email: "bad", password: "123" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(res.body.error.details)).toEqual(expect.arrayContaining(["email", "password"]));
  });

  it("нельзя зарегистрироваться сразу админом (поле role игнорируется)", async () => {
    await request(app).post("/api/auth/register").send({ email: "evil@x.com", password: "password123", role: "ADMIN" });
    const row = (await pool.query("SELECT role FROM users WHERE email='evil@x.com'")).rows[0];
    expect(row.role).toBe("CUSTOMER");
  });

  it("битый JSON даёт 400, а не падение сервера", async () => {
    const res = await request(app).post("/api/auth/register").set("Content-Type", "application/json").send("{oops");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("BAD_JSON");
  });
});

describe("вход и сессия", () => {
  it("верный пароль: 200 и httpOnly cookie", async () => {
    const res = await request(app).post("/api/auth/login").send(creds);
    expect(res.status).toBe(200);
    const cookie = String(res.headers["set-cookie"]);
    expect(cookie).toContain("cinematix_token=");
    expect(cookie).toContain("HttpOnly");
  });

  it("неверный пароль и неизвестный email дают одинаковую ошибку 401", async () => {
    const a = await request(app).post("/api/auth/login").send({ ...creds, password: "wrongpass1" });
    const b = await request(app).post("/api/auth/login").send({ email: "nobody@x.com", password: "password123" });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body).toEqual(b.body);
  });

  it("/me с cookie возвращает пользователя, без cookie 401", async () => {
    const agent = request.agent(app);
    expect((await agent.get("/api/auth/me")).status).toBe(401);
    await agent.post("/api/auth/login").send(creds);
    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(creds.email);
  });

  it("после logout /me снова 401", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send(creds);
    expect((await agent.post("/api/auth/logout")).status).toBe(204);
    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });

  it("подделанный токен отклоняется", async () => {
    const res = await request(app).get("/api/auth/me").set("Cookie", "cinematix_token=fake.token.here");
    expect(res.status).toBe(401);
  });
});

describe("проверка ролей (requireRole)", () => {
  it("CUSTOMER получает 403 на маршруте менеджера, MANAGER проходит", async () => {
    const { signToken } = await import("../src/auth/token.js");
    const test = express();
    test.use(cookieParser());
    test.get("/m", requireAuth, requireRole("MANAGER"), (_q, r) => { r.json({ ok: true }); });
    test.use((e: any, _q: any, r: any, _n: any) => r.status(e.status).json({ code: e.code }));
    const cust = signToken({ sub: "1", role: "CUSTOMER", cinemaId: null });
    const mgr = signToken({ sub: "2", role: "MANAGER", cinemaId: "1" });
    expect((await request(test).get("/m")).status).toBe(401);
    expect((await request(test).get("/m").set("Cookie", `cinematix_token=${cust}`)).status).toBe(403);
    expect((await request(test).get("/m").set("Cookie", `cinematix_token=${mgr}`)).status).toBe(200);
  });
});
