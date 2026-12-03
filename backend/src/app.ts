import express from "express";

// Фабрика приложения: отдельно от server.ts, чтобы тесты могли
// создавать приложение без открытия сетевого порта.
export function createApp() {
  const app = express();
  app.use(express.json());

  // Проверка живости сервиса. Позже здесь добавим проверку БД.
  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Единый формат ошибки для неизвестных маршрутов.
  app.use((_req, res) => {
    res.status(404).json({
      error: { code: "NOT_FOUND", message: "Маршрут не найден", details: null },
    });
  });

  return app;
}
