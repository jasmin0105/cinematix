import { createPool } from "./pool.js";

// Демо-данные для разработки. Повторный запуск безопасен: если кинотеатры уже есть, ничего не делаем.
const pool = createPool();
try {
  const exists = (await pool.query("SELECT 1 FROM cinemas LIMIT 1")).rowCount;
  if (exists) {
    console.log("Данные уже есть, сид пропущен");
  } else {
    const cinema = (await pool.query(
      "INSERT INTO cinemas(name, city, timezone) VALUES ('CinemaTix Центр','Бишкек','Asia/Bishkek') RETURNING id")).rows[0];
    const hall = (await pool.query("INSERT INTO halls(cinema_id,name) VALUES ($1,'Зал 1') RETURNING id", [cinema.id])).rows[0];
    // 5 рядов по 8 мест
    await pool.query(
      `INSERT INTO seats(hall_id,row_no,seat_no)
       SELECT $1, r, s FROM generate_series(1,5) r, generate_series(1,8) s`, [hall.id]);
    const film = (await pool.query(
      "INSERT INTO films(cinema_id,title,duration_min) VALUES ($1,'Демо-фильм',110) RETURNING id", [cinema.id])).rows[0];
    // Три сеанса: завтра, +2 дня, +3 дня в 18:00 (по часовому поясу сессии БД). Конец = начало + 110 мин + 15 мин уборки.
    for (const days of [1, 2, 3]) {
      await pool.query(
        `INSERT INTO screenings(cinema_id,hall_id,film_id,starts_at,blocked_until,price_cents)
         VALUES ($1,$2,$3, date_trunc('day', now()) + make_interval(days => $4, hours => 18),
                 date_trunc('day', now()) + make_interval(days => $4, hours => 18, mins => 125), 800)`,
        [cinema.id, hall.id, film.id, days]);
    }
    console.log("Сид выполнен: 1 кинотеатр, 1 зал (40 мест), 1 фильм, 3 сеанса");
  }
} finally {
  await pool.end();
}
