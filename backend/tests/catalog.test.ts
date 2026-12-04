import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import type pg from "pg";
import { freshDb } from "./helpers.js";
import { createApp } from "../src/app.js";

let pool: pg.Pool;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  pool = await freshDb();
  app = createApp(pool);
});

afterAll(async () => {
  await pool.end();
});

describe("Catalog & Seats API", () => {
  it("returns active films list and supports filters", async () => {
    const cinema = await pool.query(
      `INSERT INTO cinemas (name, city, timezone) VALUES ('Cinema 1', 'Bishkek', 'Asia/Bishkek') RETURNING id`
    );
    const cinemaId = cinema.rows[0].id;

    const hall = await pool.query(
      `INSERT INTO halls (cinema_id, name) VALUES ($1, 'Hall 1') RETURNING id`,
      [cinemaId]
    );
    const hallId = hall.rows[0].id;

    const film = await pool.query(
      `INSERT INTO films (cinema_id, title, duration_min, is_active) VALUES ($1, 'Dune Test', 150, true) RETURNING id`,
      [cinemaId]
    );
    const filmId = film.rows[0].id;

    await pool.query(
      `INSERT INTO screenings (cinema_id, hall_id, film_id, starts_at, blocked_until, price_cents)
       VALUES ($1, $2, $3, now() + interval '2 hours', now() + interval '4 hours 45 minutes', 50000)`,
      [cinemaId, hallId, filmId]
    );

    const res = await request(app).get("/api/movies?q=Dune");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.items[0].title).toBe("Dune Test");
  });

  it("returns 400 on invalid id and 404 on unknown movie", async () => {
    const bad = await request(app).get("/api/movies/abc");
    expect(bad.status).toBe(400);

    const missing = await request(app).get("/api/movies/999999");
    expect(missing.status).toBe(404);
  });

  it("returns screening seats with occupied flag", async () => {
    const cinema = await pool.query(
      `INSERT INTO cinemas (name, city, timezone) VALUES ('Seat Cinema', 'Bishkek', 'Asia/Bishkek') RETURNING id`
    );
    const cinemaId = cinema.rows[0].id;

    const hall = await pool.query(
      `INSERT INTO halls (cinema_id, name) VALUES ($1, 'Main Hall') RETURNING id`,
      [cinemaId]
    );
    const hallId = hall.rows[0].id;

    const seat1 = await pool.query(
      `INSERT INTO seats (hall_id, row_no, seat_no) VALUES ($1, 1, 1) RETURNING id`,
      [hallId]
    );
    await pool.query(
      `INSERT INTO seats (hall_id, row_no, seat_no) VALUES ($1, 1, 2) RETURNING id`,
      [hallId]
    );

    const film = await pool.query(
      `INSERT INTO films (cinema_id, title, duration_min, is_active) VALUES ($1, 'Seat Movie', 120, true) RETURNING id`,
      [cinemaId]
    );
    const filmId = film.rows[0].id;

    const screening = await pool.query(
      `INSERT INTO screenings (cinema_id, hall_id, film_id, starts_at, blocked_until, price_cents)
       VALUES ($1, $2, $3, now() + interval '3 hours', now() + interval '5 hours 15 minutes', 40000)
       RETURNING id`,
      [cinemaId, hallId, filmId]
    );
    const screeningId = screening.rows[0].id;

    const user = await pool.query(
      `INSERT INTO users (email, password_hash, role) VALUES ('buyer@example.com', 'hash', 'CUSTOMER') RETURNING id`
    );
    const userId = user.rows[0].id;

    const booking = await pool.query(
      `INSERT INTO bookings (user_id, screening_id, status) VALUES ($1, $2, 'ACTIVE') RETURNING id`,
      [userId, screeningId]
    );
    const bookingId = booking.rows[0].id;

    await pool.query(
      `INSERT INTO tickets (booking_id, screening_id, seat_id, price_cents, status)
       VALUES ($1, $2, $3, 40000, 'ACTIVE')`,
      [bookingId, screeningId, seat1.rows[0].id]
    );

    const res = await request(app).get(`/api/screenings/${screeningId}/seats`);
    expect(res.status).toBe(200);
    expect(res.body.seats.length).toBe(2);

    const firstSeat = res.body.seats.find((s: { seatNo: number }) => s.seatNo === 1);
    const secondSeat = res.body.seats.find((s: { seatNo: number }) => s.seatNo === 2);
    expect(firstSeat.occupied).toBe(true);
    expect(secondSeat.occupied).toBe(false);
  });
});
