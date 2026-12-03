import "dotenv/config";
import pg from "pg";

// Один общий пул соединений на всё приложение.
// Строка подключения берётся из переменной окружения DATABASE_URL.
export function createPool(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL не задан (см. .env.example)");
  return new pg.Pool({ connectionString: url });
}
