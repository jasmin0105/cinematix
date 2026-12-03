-- Сеансы. Составные внешние ключи гарантируют, что зал и фильм
-- принадлежат тому же кинотеатру, что и сеанс.
CREATE TABLE screenings (
  id            bigserial PRIMARY KEY,
  cinema_id     bigint NOT NULL REFERENCES cinemas(id),
  hall_id       bigint NOT NULL,
  film_id       bigint NOT NULL,
  starts_at     timestamptz NOT NULL,
  blocked_until timestamptz NOT NULL,       -- конец фильма + 15 минут на уборку
  price_cents   int NOT NULL CHECK (price_cents > 0),  -- деньги в центах
  FOREIGN KEY (hall_id, cinema_id) REFERENCES halls (id, cinema_id),
  FOREIGN KEY (film_id, cinema_id) REFERENCES films (id, cinema_id),
  CHECK (blocked_until > starts_at),
  -- Два сеанса в одном зале не могут пересекаться по времени.
  CONSTRAINT no_hall_overlap EXCLUDE USING gist (
    hall_id WITH =,
    tstzrange(starts_at, blocked_until, '[)') WITH &&
  )
);
CREATE INDEX ix_screenings_cinema_start ON screenings (cinema_id, starts_at);
CREATE INDEX ix_screenings_film_start ON screenings (film_id, starts_at);
