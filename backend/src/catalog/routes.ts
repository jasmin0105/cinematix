import { Router } from "express";
import type pg from "pg";
import { ApiError } from "../lib/errors.js";

function parsePositiveInt(raw: string | undefined, fieldName: string): number | undefined {
  if (raw === undefined || raw === "") return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new ApiError(400, "BAD_REQUEST", `Параметр ${fieldName} должен быть положительным целым числом`);
  }
  return n;
}

export function catalogRouter(pool: pg.Pool) {
  const router = Router();

  // Список фильмов (афиша) с опциональными фильтрами: ?q= и ?cinemaId=
  router.get("/movies", async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const cinemaId = parsePositiveInt(
      typeof req.query.cinemaId === "string" ? req.query.cinemaId : undefined,
      "cinemaId",
    );

    const conditions: string[] = ["f.is_active = true"];
    const params: unknown[] = [];

    if (q.length > 0) {
      params.push(`%${q}%`);
      conditions.push(`f.title ILIKE $${params.length}`);
    }

    if (cinemaId !== undefined) {
      params.push(cinemaId);
      conditions.push(`f.cinema_id = $${params.length}`);
    }

    const sql = `
      SELECT
        f.id,
        f.cinema_id AS "cinemaId",
        f.title,
        f.duration_min AS "durationMin",
        MIN(s.price_cents) FILTER (WHERE s.starts_at > now()) AS "minPriceCents",
        COUNT(s.id) FILTER (WHERE s.starts_at > now()) AS "upcomingScreeningsCount"
      FROM films f
      LEFT JOIN screenings s ON s.film_id = f.id AND s.cinema_id = f.cinema_id
      WHERE ${conditions.join(" AND ")}
      GROUP BY f.id, f.cinema_id, f.title, f.duration_min
      ORDER BY f.id ASC
    `;

    const { rows } = await pool.query(sql, params);
    res.json({ items: rows });
  });

  // Карточка фильма + ближайшие сеансы
  router.get("/movies/:id", async (req, res) => {
    const movieId = parsePositiveInt(req.params.id, "id");
    if (movieId === undefined) {
      throw new ApiError(400, "BAD_REQUEST", "Некорректный идентификатор фильма");
    }

    const movieRes = await pool.query(
      `
      SELECT id, cinema_id AS "cinemaId", title, duration_min AS "durationMin", is_active AS "isActive"
      FROM films
      WHERE id = $1 AND is_active = true
      `,
      [movieId],
    );

    if (movieRes.rowCount === 0) {
      throw new ApiError(404, "NOT_FOUND", "Фильм не найден");
    }

    const screeningsRes = await pool.query(
      `
      SELECT
        s.id,
        s.cinema_id AS "cinemaId",
        s.hall_id AS "hallId",
        s.starts_at AS "startsAt",
        s.blocked_until AS "blockedUntil",
        s.price_cents AS "priceCents"
      FROM screenings s
      WHERE s.film_id = $1 AND s.starts_at > now()
      ORDER BY s.starts_at ASC
      `,
      [movieId],
    );

    res.json({
      movie: movieRes.rows[0],
      screenings: screeningsRes.rows,
    });
  });

  // Информация о конкретном сеансе
  router.get("/screenings/:id", async (req, res) => {
    const screeningId = parsePositiveInt(req.params.id, "id");
    if (screeningId === undefined) {
      throw new ApiError(400, "BAD_REQUEST", "Некорректный идентификатор сеанса");
    }

    const { rows } = await pool.query(
      `
      SELECT
        s.id,
        s.cinema_id AS "cinemaId",
        s.hall_id AS "hallId",
        s.film_id AS "filmId",
        f.title AS "filmTitle",
        f.duration_min AS "durationMin",
        s.starts_at AS "startsAt",
        s.blocked_until AS "blockedUntil",
        s.price_cents AS "priceCents"
      FROM screenings s
      JOIN films f ON f.id = s.film_id
      WHERE s.id = $1
      `,
      [screeningId],
    );

    if (rows.length === 0) {
      throw new ApiError(404, "NOT_FOUND", "Сеанс не найден");
    }

    res.json(rows[0]);
  });

  // Схема зала по сеансу: места + признак occupied по активным билетам
  router.get("/screenings/:id/seats", async (req, res) => {
    const screeningId = parsePositiveInt(req.params.id, "id");
    if (screeningId === undefined) {
      throw new ApiError(400, "BAD_REQUEST", "Некорректный идентификатор сеанса");
    }

    const screeningCheck = await pool.query(
      `SELECT id, price_cents AS "priceCents" FROM screenings WHERE id = $1`,
      [screeningId],
    );
    if (screeningCheck.rowCount === 0) {
      throw new ApiError(404, "NOT_FOUND", "Сеанс не найден");
    }

    const priceCents = screeningCheck.rows[0].priceCents as number;

    const { rows } = await pool.query(
      `
      SELECT
        st.id,
        st.hall_id AS "hallId",
        st.row_no AS "rowNo",
        st.seat_no AS "seatNo",
        (t.id IS NOT NULL) AS occupied
      FROM screenings sc
      JOIN seats st ON st.hall_id = sc.hall_id
      LEFT JOIN tickets t
        ON t.screening_id = sc.id
       AND t.seat_id = st.id
       AND t.status = 'ACTIVE'
      WHERE sc.id = $1
      ORDER BY st.row_no ASC, st.seat_no ASC
      `,
      [screeningId],
    );

    res.json({
      screeningId,
      priceCents,
      seats: rows,
    });
  });

  return router;
}
