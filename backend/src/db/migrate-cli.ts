import { createPool } from "./pool.js";
import { migrate } from "./migrate.js";

const pool = createPool();
try {
  const applied = await migrate(pool);
  console.log(applied.length ? `Применено: ${applied.join(", ")}` : "Новых миграций нет");
} finally {
  await pool.end();
}
