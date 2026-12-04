import { Router } from "express";
import type pg from "pg";
import { z } from "zod";
import { ApiError } from "../lib/errors.js";
import { hashPassword, verifyPassword } from "./password.js";
import { COOKIE_NAME, signToken } from "./token.js";
import { requireAuth } from "./middleware.js";

const credentials = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8, "Пароль должен быть не короче 8 символов").max(128),
});

const cookieOptions = {
  httpOnly: true,                       // JavaScript в браузере не видит cookie (защита от кражи через XSS)
  sameSite: "lax" as const,             // защита от CSRF
  secure: process.env.NODE_ENV === "production",
  maxAge: 7 * 24 * 3600 * 1000,
};

export function authRouter(pool: pg.Pool) {
  const r = Router();

  // Регистрация: всегда роль CUSTOMER. Менеджеров создаёт только админ (этап 6).
  r.post("/register", async (req, res) => {
    const parsed = credentials.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "Неверные данные", parsed.error.flatten().fieldErrors);
    const { email, password } = parsed.data;
    const hash = await hashPassword(password);
    try {
      const { rows } = await pool.query(
        "INSERT INTO users(email, password_hash, role) VALUES ($1,$2,'CUSTOMER') RETURNING id, email, role",
        [email, hash],
      );
      res.status(201).json({ user: rows[0] });
    } catch (e) {
      if ((e as { code?: string }).code === "23505") throw new ApiError(409, "EMAIL_TAKEN", "Этот email уже зарегистрирован");
      throw e;
    }
  });

  // Вход. Одинаковая ошибка для «нет такого email» и «неверный пароль»,
  // чтобы нельзя было узнать, какие email зарегистрированы.
  r.post("/login", async (req, res) => {
    const parsed = credentials.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "Неверные данные", parsed.error.flatten().fieldErrors);
    const { email, password } = parsed.data;
    const { rows } = await pool.query(
      "SELECT id, email, role, cinema_id, password_hash FROM users WHERE lower(email) = lower($1)", [email]);
    const u = rows[0];
    const ok = u ? await verifyPassword(u.password_hash, password) : false;
    if (!u || !ok) throw new ApiError(401, "INVALID_CREDENTIALS", "Неверный email или пароль");
    const token = signToken({ sub: String(u.id), role: u.role, cinemaId: u.cinema_id ? String(u.cinema_id) : null });
    res.cookie(COOKIE_NAME, token, cookieOptions).json({ user: { id: u.id, email: u.email, role: u.role } });
  });

  r.post("/logout", (_req, res) => {
    res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: undefined }).status(204).end();
  });

  // Кто я? Нужен фронтенду, чтобы узнать, вошёл ли пользователь.
  r.get("/me", requireAuth, async (req, res) => {
    const { rows } = await pool.query("SELECT id, email, role, cinema_id FROM users WHERE id = $1", [req.user!.sub]);
    if (!rows[0]) throw new ApiError(401, "UNAUTHENTICATED", "Пользователь не найден");
    res.json({ user: rows[0] });
  });

  return r;
}
