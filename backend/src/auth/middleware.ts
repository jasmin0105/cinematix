import type { Request, Response, NextFunction } from "express";
import { ApiError } from "../lib/errors.js";
import { COOKIE_NAME, verifyToken, type Role, type TokenPayload } from "./token.js";

declare module "express-serve-static-core" {
  interface Request { user?: TokenPayload }
}

// Достаёт пользователя из httpOnly-cookie. Нет cookie или токен плохой — 401.
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return next(new ApiError(401, "UNAUTHENTICATED", "Нужно войти в систему"));
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    next(new ApiError(401, "UNAUTHENTICATED", "Сессия недействительна, войдите заново"));
  }
}

// Проверка роли. Вошёл, но роль не та — 403.
export const requireRole = (...roles: Role[]) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(403, "FORBIDDEN", "Недостаточно прав"));
  }
  next();
};
