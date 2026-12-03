# CinemaTix

Система бронирования билетов в кино. Учебный проект.
Технический дизайн: https://claude.ai/artifact/8CoGrW5y9FbaUeTpMXiMcN
План по этапам: [PLAN.md](PLAN.md)

**Текущий этап: 0 — каркас проекта.** Сейчас можно запустить сервер и тесты.

## Что нужно установить (один раз)

| Программа | Версия | Проверка |
|-----------|--------|----------|
| Node.js | 20 или новее | `node -v` |
| npm | идёт вместе с Node.js | `npm -v` |
| Git | любая | `git --version` |

Скачать Node.js: https://nodejs.org (кнопка LTS). Подходит Windows, macOS, Linux.

## Как запустить локально (этап 0)

1. Скачайте проект:
   ```bash
   git clone <URL-репозитория>
   cd cinematix
   ```
2. Установите зависимости (из корня проекта):
   ```bash
   npm install
   ```
3. Запустите тесты. Ожидаемый результат: `2 passed`.
   ```bash
   npm test
   ```
4. Запустите сервер:
   ```bash
   npm run dev
   ```
5. Откройте в браузере http://localhost:3000/health. Должно показать `{"status":"ok"}`.
   Остановить сервер: `Ctrl+C`.

Если порт 3000 занят, задайте другой.
- macOS/Linux: `PORT=3001 npm run dev`
- Windows (PowerShell): `$env:PORT=3001; npm run dev`

## Структура проекта

```
cinematix/
├── PLAN.md              план этапов и статус
├── package.json         корень: общие команды (npm workspaces)
└── backend/
    ├── src/app.ts       создание Express-приложения (маршруты)
    ├── src/server.ts    запуск сервера на порту
    └── tests/           автоматические тесты (Vitest + Supertest)
```

`app.ts` и `server.ts` разделены специально: тест импортирует приложение
без открытия порта.

## История этапов

| Этап | Что добавилось | Как проверить |
|------|----------------|---------------|
| 0 | Каркас backend, `/health`, 2 теста | `npm test`, `/health` |
