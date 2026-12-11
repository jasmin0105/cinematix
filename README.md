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
## CI/CD и проверка через GitHub Actions

- При каждом `git push` и `pull_request` в репозитории запускается workflow в `.github/workflows/`.
- Пайплайн проверяет сборку и запускает автоматические тесты бэкенда и фронтенда.
- Посмотреть статус проверок можно во вкладке **Actions** на GitHub.

## Быстрая самопроверка перед сдачей

1. `git status` и `git log -n 5 --oneline` — убедиться, что нет лишних несохранённых файлов и история чистая.
2. `docker compose up --build -d && docker compose ps` — проверить, что `db`, `backend` и `frontend` подняты, а БД в статусе `healthy`.
3. Открыть `http://localhost:8080` в браузере и `http://localhost:3000/health` для проверки API.

<-5 demo check -->

- Демо-проверка CI в GitHub Actions.
- Проверка CI в прямом эфире.
