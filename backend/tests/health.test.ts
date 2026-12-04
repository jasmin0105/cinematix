import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import type pg from "pg";
import { createApp } from "../src/app.js";
import { freshDb } from "./helpers.js";

let pool: pg.Pool;
beforeAll(async () => { pool = await freshDb(); });
afterAll(async () => pool.end());

describe("GET /health", () => {
  it("возвращает 200 и status ok (база отвечает)", async () => {
    const res = await request(createApp(pool)).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("неизвестный маршрут даёт 404 в едином формате ошибки", async () => {
    const res = await request(createApp(pool)).get("/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
