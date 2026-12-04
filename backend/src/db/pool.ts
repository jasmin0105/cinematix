import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

// .env лежит в корне проекта, а команды npm запускаются из папки backend,
// поэтому путь к файлу указываем явно.
dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../.env") });

// Один общий пул соединений на всё приложение.
// Строка подключения берётся из переменной окружения DATABASE_URL.
export function createPool(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL не задан (см. .env.example)");
  return new pg.Pool({ connectionString: url });
}
