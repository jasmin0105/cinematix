import jwt from "jsonwebtoken";

export type Role = "CUSTOMER" | "MANAGER" | "ADMIN";
export interface TokenPayload { sub: string; role: Role; cinemaId: string | null }

export const COOKIE_NAME = "cinematix_token";
const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error("JWT_SECRET не задан или короче 16 символов (см. .env.example)");
  return s;
};

// Токен живёт 7 дней. Внутри только id, роль и кинотеатр, никаких паролей.
export const signToken = (p: TokenPayload) => jwt.sign(p, secret(), { expiresIn: "7d" });
export const verifyToken = (t: string) => jwt.verify(t, secret()) as TokenPayload & jwt.JwtPayload;
