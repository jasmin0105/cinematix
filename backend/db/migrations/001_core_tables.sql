-- Кинотеатры, пользователи, залы, места, фильмы.
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE cinemas (
  id         bigserial PRIMARY KEY,
  name       text NOT NULL,
  city       text NOT NULL,
  timezone   text NOT NULL DEFAULT 'UTC',   -- время хранится в UTC, зона нужна для показа
  is_active  boolean NOT NULL DEFAULT true  -- деактивируем, а не удаляем
);

CREATE TABLE users (
  id            bigserial PRIMARY KEY,
  email         text NOT NULL,
  password_hash text NOT NULL,
  role          text NOT NULL CHECK (role IN ('CUSTOMER','MANAGER','ADMIN')),
  cinema_id     bigint REFERENCES cinemas(id),  -- заполнено только у менеджера
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT manager_has_cinema CHECK ((role = 'MANAGER') = (cinema_id IS NOT NULL))
);
-- Уникальность email без учёта регистра.
CREATE UNIQUE INDEX uq_users_email ON users (lower(email));

CREATE TABLE halls (
  id        bigserial PRIMARY KEY,
  cinema_id bigint NOT NULL REFERENCES cinemas(id),
  name      text NOT NULL,
  UNIQUE (cinema_id, name),
  UNIQUE (id, cinema_id)   -- нужен для составного внешнего ключа из screenings
);

CREATE TABLE seats (
  id       bigserial PRIMARY KEY,
  hall_id  bigint NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
  row_no   int NOT NULL CHECK (row_no > 0),
  seat_no  int NOT NULL CHECK (seat_no > 0),
  UNIQUE (hall_id, row_no, seat_no)
);

CREATE TABLE films (
  id           bigserial PRIMARY KEY,
  cinema_id    bigint NOT NULL REFERENCES cinemas(id),
  title        text NOT NULL,
  duration_min int NOT NULL CHECK (duration_min BETWEEN 1 AND 600),
  is_active    boolean NOT NULL DEFAULT true,
  UNIQUE (id, cinema_id)
);
