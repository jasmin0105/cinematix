import "express-async-errors";
import express, { type NextFunction, type Request, type Response } from "express";
import cookieParser from "cookie-parser";
import type pg from "pg";
import { ApiError } from "./lib/errors.js";
import { authRouter } from "./auth/routes.js";
import { catalogRouter } from "./catalog/routes.js";

export function createApp(pool: pg.Pool) {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());

  app.get("/health", async (_req, res) => {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  });

  app.use("/api/auth", authRouter(pool));
  app.use("/api", catalogRouter(pool));

  app.use((_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Маршрут не найден", details: null } });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    }
    if ((err as { type?: string }).type === "entity.parse.failed") {
      return res.status(400).json({ error: { code: "BAD_JSON", message: "Некорректный JSON", details: null } });
    }
    console.error(err);
    res.status(500).json({ error: { code: "INTERNAL", message: "Внутренняя ошибка сервера", details: null } });
  });

  return app;
}
