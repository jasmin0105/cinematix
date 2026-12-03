-- Бронирования и билеты. Главная защита от двойной продажи — индекс ниже.
CREATE TABLE bookings (
  id          bigserial PRIMARY KEY,
  user_id     bigint NOT NULL REFERENCES users(id),
  screening_id bigint NOT NULL REFERENCES screenings(id),
  status      text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','CANCELLED')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz
);
CREATE INDEX ix_bookings_user ON bookings (user_id, created_at DESC);

CREATE TABLE tickets (
  id           bigserial PRIMARY KEY,
  booking_id   bigint NOT NULL REFERENCES bookings(id),
  screening_id bigint NOT NULL REFERENCES screenings(id),
  seat_id      bigint NOT NULL REFERENCES seats(id),
  price_cents  int NOT NULL CHECK (price_cents > 0),  -- цена на момент покупки
  status       text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','CANCELLED'))
);
-- Одно место на один сеанс может иметь только один АКТИВНЫЙ билет.
-- Отменённые билеты не мешают: место снова можно купить.
CREATE UNIQUE INDEX uq_ticket_active_seat
  ON tickets (screening_id, seat_id) WHERE status = 'ACTIVE';
CREATE INDEX ix_tickets_booking ON tickets (booking_id);

-- Идемпотентность: повтор запроса с тем же ключом возвращает прежний результат.
CREATE TABLE idempotency_keys (
  user_id    bigint NOT NULL REFERENCES users(id),
  key        text NOT NULL,
  booking_id bigint REFERENCES bookings(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);
