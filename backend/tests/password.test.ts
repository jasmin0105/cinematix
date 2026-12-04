import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "../src/auth/password.js";

describe("пароли (argon2id)", () => {
  it("хеш не содержит пароль и начинается с $argon2id", async () => {
    const h = await hashPassword("secret123");
    expect(h).not.toContain("secret123");
    expect(h.startsWith("$argon2id$")).toBe(true);
  });
  it("верный пароль проходит, неверный нет", async () => {
    const h = await hashPassword("secret123");
    expect(await verifyPassword(h, "secret123")).toBe(true);
    expect(await verifyPassword(h, "wrong")).toBe(false);
  });
  it("один и тот же пароль даёт разные хеши (разная соль)", async () => {
    expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
  });
});
