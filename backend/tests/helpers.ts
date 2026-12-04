import type pg from "pg";
import { createPool } from "../src/db/pool.js";
import { migrate } from "../src/db/migrate.js";

process.env.JWT_SECRET ??= "test-secret-test-secret-123";

export const dbUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

// Чистая база: удаляем схему целиком и накатываем миграции заново.
export async function freshDb(): Promise<pg.Pool> {
  const pool = createPool(dbUrl);
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await migrate(pool);
  return pool;
}

// Минимальные данные: кинотеатр, зал на 3 места, фильм, сеанс, пользователь.
export async function basicData(pool: pg.Pool) {
  const q = async (sql: string, p: unknown[] = []) => (await pool.query(sql, p)).rows[0];
  const cinema = await q("INSERT INTO cinemas(name, city) VALUES ('Test', 'Bishkek') RETURNING id");
  const hall = await q("INSERT INTO halls(cinema_id, name) VALUES ($1,'H1') RETURNING id", [cinema.id]);
  for (const n of [1, 2, 3]) await pool.query("INSERT INTO seats(hall_id,row_no,seat_no) VALUES ($1,1,$2)", [hall.id, n]);
  const film = await q("INSERT INTO films(cinema_id,title,duration_min) VALUES ($1,'Film',100) RETURNING id", [cinema.id]);
  const user = await q("INSERT INTO users(email,password_hash,role) VALUES ('a@b.c','x','CUSTOMER') RETURNING id");
  const screening = await q(
    `INSERT INTO screenings(cinema_id,hall_id,film_id,starts_at,blocked_until,price_cents)
     VALUES ($1,$2,$3, now() + interval '1 day', now() + interval '1 day 115 minutes', 1000) RETURNING id`,
    [cinema.id, hall.id, film.id],
  );
  const seats = (await pool.query("SELECT id FROM seats WHERE hall_id=$1 ORDER BY seat_no", [hall.id])).rows;
  return { cinema, hall, film, user, screening, seats };
}
