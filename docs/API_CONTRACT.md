# Контракт API CinemaTix

Этот документ — договор между frontend и backend. Frontend (`frontend/src/api/`) уже написан по нему.
Если пишете backend, реализуйте эти маршруты и формы ответов, и интерфейс заработает без изменений.

Общее:
- Базовый путь `/api/v1`. Вход — по httpOnly-cookie `cinematix_token` (выдаётся при логине).
- Деньги — целые числа в центах (`1400` = 14,00 €). Время — ISO 8601 в UTC (`2026-12-05T12:00:00.000Z`).
- Идентификаторы — строки.
- Ошибка всегда в виде `{ "error": { "code": "...", "message": "...", "details": null } }`.
- Статусы: 400 валидация, 401 не вошёл, 403 нет прав, 404 не найдено (в том числе чужая бронь), 409 конфликт, 422 нарушено бизнес-правило.

Статус реализации в репозитории: `auth/*` готово, остальное пишет backend-разработчик. Пока его нет, интерфейс запускается на mock-сервере: `npm run dev:mock`.

## Аутентификация (готово)

| Метод и путь | Тело | Ответ |
|---|---|---|
| POST `/auth/register` | `{email, password}` | 201 `{user}` |
| POST `/auth/login` | `{email, password}` | 200 `{user}` + cookie |
| POST `/auth/logout` | — | 204 |
| GET `/auth/me` | — | 200 `{user}`, иначе 401 |

`user` = `{id, email, role, cinemaId}` (роль `CUSTOMER | MANAGER | ADMIN`; frontend принимает и `cinema_id`).

## Каталог (публичный)

| Путь | Ответ |
|---|---|
| GET `/cinemas` | `{items: Cinema[]}`, `Cinema = {id, name, city, address, timezone}` |
| GET `/genres` | `{items: [{id, name}]}` |
| GET `/movies?q=&cinemaId=&date=YYYY-MM-DD&genreId=&status=now_showing\|coming_soon` | `{items: Movie[]}`; все параметры необязательны; ничего не найдено = 200 и пустой список |
| GET `/movies/:id` | `{movie, schedule: [{cinema, days: [{date, screenings: [{id, startsAt, hallName, minPriceCents}]}]}]}` |
| GET `/screenings/:id` | `{screening: {id, startsAt, endsAt, standardPriceCents, premiumPriceCents, movie, cinema, hall}}` |
| GET `/screenings/:id/seats` | `{seats: [{id, rowLabel, number, zone: STANDARD\|PREMIUM, occupied}]}` |

`Movie = {id, title, description, durationMin, ageRating, genres: [{id,name}], status, releaseDate, minPriceCents}`.

## Бронирование (нужен вход)

| Путь | Что делает |
|---|---|
| POST `/bookings` | Тело `{screeningId, seatIds[]}`, заголовок `Idempotency-Key`. 201 `{booking}`. Все места или ни одного. Если место занято: 409 `SEAT_UNAVAILABLE`, `details: {unavailableSeatIds: [...]}`. Больше 10 мест: 422 `TOO_MANY_SEATS`. Сеанс уже начался: 422 `SCREENING_STARTED` |
| GET `/bookings/:id` | `{booking}`; чужая бронь = 404 |
| GET `/me/bookings?tab=upcoming\|past\|cancelled` | `{items: Booking[]}` |
| POST `/bookings/:id/cancel` | `{booking}`; позже чем за 30 минут до начала: 409 `CANCEL_DEADLINE_PASSED`; уже отменена: 409 `ALREADY_CANCELLED` |

`Booking = {id, status: CONFIRMED|CANCELLED, createdAt, cancelledAt, totalCents, cancelDeadline, canCancel, screening: {id, startsAt, movieTitle, cinemaName, cinemaTimezone, hallName}, tickets: [{id, rowLabel, number, zone, priceCents}]}`.

## Менеджер (роль MANAGER, кинотеатр берётся из токена, не из запроса)

| Путь | Что делает |
|---|---|
| GET `/manager/options` | `{cinema, movies: [{id,title,durationMin}], halls: [{id,name,capacity}]}` для формы |
| GET `/manager/screenings` | `{items: [{id, startsAt, endsAt, movie, hall, standardPriceCents, premiumPriceCents, soldCount, capacity}]}` |
| POST `/manager/screenings` | Тело `{movieId, hallId, startsAt, standardPriceCents, premiumPriceCents}`. 201. Пересечение в зале: 409 `HALL_OVERLAP` (`details.nextFreeAt`). Начало в прошлом: 422 |
| DELETE `/manager/screenings/:id` | 204; есть брони: 409 `SCREENING_HAS_BOOKINGS` |
| GET `/manager/screenings/:id/tickets` | `{tickets: [{ticketId, seat, priceCents, customerEmail, status}], totalCents}` |

## Администратор (роль ADMIN)

| Путь | Что делает |
|---|---|
| GET `/admin/cinemas` | `{items: Cinema[]}` включая неактивные (`isActive`) |
| POST `/admin/cinemas` | Тело `{name, city, address, timezone}`, 201 `{cinema}` |
| PATCH `/admin/cinemas/:id` | Тело `{isActive}`, `{cinema}`. Кинотеатры деактивируют, а не удаляют |
