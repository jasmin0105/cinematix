import argon2 from "argon2";

// argon2id — современный алгоритм хеширования паролей.
// Он намеренно медленный и жадный до памяти, чтобы подбор паролей был дорогим.
// Соль генерируется автоматически и хранится внутри самой строки хеша.
export const hashPassword = (plain: string) => argon2.hash(plain, { type: argon2.argon2id });

export const verifyPassword = (hash: string, plain: string) => argon2.verify(hash, plain);
