import { createApp } from "./app.js";
import { createPool } from "./db/pool.js";

const pool = createPool(); // заодно загружает .env

// Проверяем настройки при старте, а не при первом входе пользователя.
if ((process.env.JWT_SECRET ?? "").length < 16) {
  console.error("JWT_SECRET не задан или короче 16 символов. Скопируйте .env.example в .env");
  process.exit(1);
}

const port = Number(process.env.PORT ?? 3000);

createApp(pool).listen(port, () => {
  console.log(`CinemaTix backend: http://localhost:${port}/health`);
});
