import { defineConfig } from "vitest/config";

// Тесты с базой делят одну БД, поэтому файлы запускаем по очереди.
export default defineConfig({ test: { fileParallelism: false } });
