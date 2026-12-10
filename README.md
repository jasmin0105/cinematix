# CinemaTix

Система бронирования билетов в кино.

## Запуск через Docker Compose

1. `cp .env.example .env`
2. `docker compose up --build -d`
3. Откройте http://localhost:8080 (фронтенд и API) и http://localhost:3000/health (проверка бэкенда).
4. Остановка: `docker compose down` (или `docker compose down -v` для удаления тома БД).

## Запуск локально

1. `npm install`
2. `docker compose up -d db`
3. `npm run db:migrate && npm run db:seed`
4. `npm test`
5. `npm run dev`
