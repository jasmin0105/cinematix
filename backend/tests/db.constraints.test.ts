import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type pg from "pg";
import { freshDb, basicData } from "./helpers.js";

let pool: pg.Pool;
let d: Awaited<ReturnType<typeof basicData>>;

beforeAll(async () => {
  pool = await freshDb();
  d = await basicData(pool);
});
afterAll(async () => pool.end());

async function newBooking() {
  return (await pool.query("INSERT INTO bookings(user_id,screening_id) VALUES ($1,$2) RETURNING id", [d.user.id, d.screening.id])).rows[0].id;
}
const sellTicket = (bookingId: number, seatId: number) =>
  pool.query("INSERT INTO tickets(booking_id,screening_id,seat_id,price_cents) VALUES ($1,$2,$3,1000)", [bookingId, d.screening.id, seatId]);

describe("защита от двойной продажи места", () => {
  it("второй активный билет на то же место отклоняется (23505)", async () => {
    await sellTicket(await newBooking(), d.seats[0].id);
    await expect(sellTicket(await newBooking(), d.seats[0].id)).rejects.toMatchObject({ code: "23505" });
  });

  it("после отмены билета место можно продать снова", async () => {
    await pool.query("UPDATE tickets SET status='CANCELLED' WHERE seat_id=$1", [d.seats[0].id]);
    await expect(sellTicket(await newBooking(), d.seats[0].id)).resolves.toBeDefined();
  });

  it("параллельная покупка одного места: успешна ровно одна", async () => {
    const ids = await Promise.all([newBooking(), newBooking(), newBooking(), newBooking(), newBooking()]);
    const results = await Promise.allSettled(ids.map((b) => sellTicket(b, d.seats[1].id)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(4);
  });
});

describe("сеансы", () => {
  const insert = (startOffset: string, endOffset: string) =>
    pool.query(
      `INSERT INTO screenings(cinema_id,hall_id,film_id,starts_at,blocked_until,price_cents)
       VALUES ($1,$2,$3, now() + $4::interval, now() + $5::interval, 1000)`,
      [d.cinema.id, d.hall.id, d.film.id, startOffset, endOffset],
    );

  it("пересечение по времени в одном зале запрещено (23P01)", async () => {
    await expect(insert("1 day 60 minutes", "1 day 180 minutes")).rejects.toMatchObject({ code: "23P01" });
  });

  it("сеанс сразу после уборки разрешён (границы полуоткрытые)", async () => {
    await expect(insert("1 day 115 minutes", "1 day 230 minutes")).resolves.toBeDefined();
  });

  it("зал из другого кинотеатра нельзя привязать к сеансу (составной FK)", async () => {
    const c2 = (await pool.query("INSERT INTO cinemas(name,city) VALUES ('Other','X') RETURNING id")).rows[0].id;
    await expect(
      pool.query(
        `INSERT INTO screenings(cinema_id,hall_id,film_id,starts_at,blocked_until,price_cents)
         VALUES ($1,$2,$3, now() + interval '5 days', now() + interval '5 days 2 hours', 1000)`,
        [c2, d.hall.id, d.film.id],
      ),
    ).rejects.toMatchObject({ code: "23503" });
  });
});

describe("пользователи", () => {
  it("email уникален без учёта регистра", async () => {
    await expect(
      pool.query("INSERT INTO users(email,password_hash,role) VALUES ('A@B.C','x','CUSTOMER')"),
    ).rejects.toMatchObject({ code: "23505" });
  });

  it("менеджер обязан иметь кинотеатр", async () => {
    await expect(
      pool.query("INSERT INTO users(email,password_hash,role) VALUES ('m@b.c','x','MANAGER')"),
    ).rejects.toMatchObject({ code: "23514" });
  });
});
