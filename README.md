# CinemaTix

Система бронирования билетов в кино. Учебный проект.
Технический дизайн: https://claude.ai/artifact/8CoGrW5y9FbaUeTpMXiMcN
План по этапам: [PLAN.md](PLAN.md)

**Текущий этап: 2 — аутентификация.** Работает регистрация, вход и выход, роли. Можно проверить через тесты и через `curl`.

## Что нужно установить (один раз)

| Программа | Версия | Проверка |
|-----------|--------|----------|
| Node.js | 20 или новее | `node -v` |
| npm | идёт вместе с Node.js | `npm -v` |
| Git | любая | `git --version` |
| Docker Desktop | любая свежая | `docker -v` (нужен с этапа 1, для базы данных) |

Скачать Node.js: https://nodejs.org (кнопка LTS). Подходит Windows, macOS, Linux.

## Как запустить локально (этап 2)

1. Скачайте проект:
   ```bash
   git clone https://github.com/jasmin0105/cinematix.git
   cd cinematix
   ```
2. Установите зависимости:
   ```bash
   npm install
   ```
3. Создайте файл настроек. Он нужен, чтобы приложение знало адрес базы и секрет для подписи токенов (`JWT_SECRET`, не короче 16 символов).
   - macOS/Linux: `cp .env.example .env`
   - Windows: `copy .env.example .env`
4. Запустите базу данных (Docker Desktop должен быть открыт). Первый раз скачивается образ, это 1-2 минуты:
   ```bash
   docker compose up -d db
   ```
   Проверка: `docker compose ps` показывает `healthy`.
5. Создайте таблицы (миграции) и демо-данные:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
   Ожидаемо: `Применено: 001_core_tables.sql, 002_screenings.sql, 003_bookings_tickets.sql`, затем `Сид выполнен`.
6. Запустите тесты. Ожидаемый результат: `24 passed`.
   ```bash
   npm test
   ```
   Внимание: тесты **очищают** базу из `.env` и создают таблицы заново. Для разработки это нормально, но не запускайте их на базе с нужными данными. После тестов снова выполните шаг 5.
7. Запустите сервер:
   ```bash
   npm run dev
   ```
   Откройте http://localhost:3000/health, должно показать `{"status":"ok"}`. Остановить: `Ctrl+C`.

8. Проверьте регистрацию и вход вручную. Сервер из шага 7 должен работать, команды выполняйте в другом окне терминала.
   (На Windows используйте Git Bash или WSL, в обычном PowerShell `curl` ведёт себя иначе.)
   ```bash
   # регистрация, ожидаем 201 и {"user":{...,"role":"CUSTOMER"}}
   curl -i -X POST localhost:3000/api/auth/register -H "Content-Type: application/json" \
        -d '{"email":"me@example.com","password":"password123"}'

   # вход, ожидаем 200 и заголовок Set-Cookie: cinematix_token=...; HttpOnly
   # -c cookies.txt сохраняет cookie в файл
   curl -i -c cookies.txt -X POST localhost:3000/api/auth/login -H "Content-Type: application/json" \
        -d '{"email":"me@example.com","password":"password123"}'

   # кто я? -b cookies.txt отправляет cookie обратно. Ожидаем 200 и ваш email
   curl -i -b cookies.txt localhost:3000/api/auth/me

   # без cookie ожидаем 401 UNAUTHENTICATED
   curl -i localhost:3000/api/auth/me
   ```

Остановить базу: `docker compose down`. Удалить вместе с данными: `docker compose down -v`.

Если порт 3000 занят, задайте другой.
- macOS/Linux: `PORT=3001 npm run dev`
- Windows (PowerShell): `$env:PORT=3001; npm run dev`

### Что проверяют тесты этапа 1

Главное: база сама не даёт нарушить правила, даже если в коде будет ошибка.
- Второй активный билет на то же место отклоняется (частичный уникальный индекс `uq_ticket_active_seat`).
- При 5 одновременных покупках одного места успешна ровно одна.
- После отмены билета место можно купить снова.
- Два сеанса в одном зале не могут пересекаться (ограничение `EXCLUDE`). Сеанс сразу после уборки разрешён.
- Зал или фильм из чужого кинотеатра привязать к сеансу нельзя (составной внешний ключ).
- Email уникален без учёта регистра. Менеджер обязан иметь кинотеатр.

### Что проверяют тесты этапа 2

- Пароль хранится только как хеш argon2id, у одного пароля разные хеши (разная соль).
- Регистрация: роль всегда `CUSTOMER` (поле `role` в запросе игнорируется), повтор email в любом регистре даёт 409, плохие данные дают 400 со списком полей.
- Вход: cookie с флагом `HttpOnly`; для неверного пароля и неизвестного email ответ одинаковый (нельзя выяснить, какие email есть в системе).
- `/me` без cookie, после выхода и с поддельным токеном даёт 401.
- Роли: покупатель получает 403 на маршруте менеджера, менеджер проходит.

### Формат ошибок API

Все ошибки приходят в одном виде: `{"error": {"code": "EMAIL_TAKEN", "message": "...", "details": null}}`.

## Структура проекта

```
cinematix/
├── PLAN.md              план этапов и статус
├── package.json         корень: общие команды (npm workspaces)
├── docker-compose.yml   PostgreSQL 16 для разработки
├── .env.example         шаблон настроек
└── backend/
    ├── db/migrations/   SQL-файлы схемы БД, применяются по порядку
    ├── src/app.ts       создание Express-приложения (маршруты)
    ├── src/server.ts    запуск сервера на порту
    ├── src/db/          подключение к БД, раннер миграций, сид
    ├── src/auth/        пароли (argon2id), JWT, middleware, маршруты /api/auth
    ├── src/lib/         общий код (формат ошибок)
    └── tests/           автоматические тесты (Vitest + Supertest)
```

`app.ts` и `server.ts` разделены специально: тест импортирует приложение
без открытия порта.

## История этапов

| Этап | Что добавилось | Как проверить |
|------|----------------|---------------|
| 0 | Каркас backend, `/health`, 2 теста | `npm test`, `/health` |
| 1 | PostgreSQL в Docker, 3 миграции (9 таблиц), сид, 8 тестов ограничений БД | `docker compose up -d db`, `npm run db:migrate`, `npm test` |
| 2 | Регистрация, вход, выход, `/me`, JWT в httpOnly cookie, роли, 14 новых тестов | `npm test`, команды `curl` из шага 8 |
