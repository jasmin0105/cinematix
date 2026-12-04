import { describe, it, expect, beforeAll } from "vitest";
import { installMock } from "../src/mock/mockServer";
import { api } from "../src/api/endpoints";
import { ApiError } from "../src/api/client";

// Проверяем правила бизнеса на mock-сервере (он реализует тот же контракт, что и будущий backend).
const fail = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e as ApiError; } throw new Error("ожидалась ошибка"); };

beforeAll(() => { localStorage.clear(); installMock(); });

describe("mock API: бронирование", () => {
  it("без входа бронировать нельзя (401)", async () => {
    const e = await fail(api.book("s-later", ["h3-A1"], "k0"));
    expect(e.status).toBe(401);
  });

  it("всё или ничего: если одно место занято, не продаётся ни одно", async () => {
    await api.login("demo@cinematix.kg", "password123");
    const seats = await api.seats("s-later");
    const free = seats.find((s) => !s.occupied)!;
    const taken = seats.find((s) => s.occupied)!;
    const e = await fail(api.book("s-later", [free.id, taken.id], "k1"));
    expect(e.status).toBe(409);
    expect(e.code).toBe("SEAT_UNAVAILABLE");
    expect((e.details as { unavailableSeatIds: string[] }).unavailableSeatIds).toEqual([taken.id]);
    expect((await api.seats("s-later")).find((s) => s.id === free.id)!.occupied).toBe(false); // свободное так и осталось свободным
  });

  it("успешная бронь занимает места, повтор с тем же Idempotency-Key возвращает ту же бронь", async () => {
    const free = (await api.seats("s-later")).filter((s) => !s.occupied).slice(0, 2).map((s) => s.id);
    const b1 = await api.book("s-later", free, "same-key");
    const b2 = await api.book("s-later", free, "same-key");
    expect(b2.id).toBe(b1.id);
    expect(b1.tickets).toHaveLength(2);
    const after = await api.seats("s-later");
    expect(after.filter((s) => free.includes(s.id)).every((s) => s.occupied)).toBe(true);
    const again = await fail(api.book("s-later", free, "other-key"));
    expect(again.code).toBe("SEAT_UNAVAILABLE");
  });

  it("не больше 10 мест за бронь (422)", async () => {
    const many = (await api.seats("s1")).filter((s) => !s.occupied).slice(0, 11).map((s) => s.id);
    expect((await fail(api.book("s1", many, "k-many"))).code).toBe("TOO_MANY_SEATS");
  });
});

describe("mock API: отмена", () => {
  it("за 25 минут до начала отмена запрещена, canCancel = false", async () => {
    const soon = (await api.myBookings("upcoming")).find((b) => b.screening.id === "s-soon")!;
    expect(soon.canCancel).toBe(false);
    expect((await fail(api.cancelBooking(soon.id))).code).toBe("CANCEL_DEADLINE_PASSED");
  });

  it("обычная бронь отменяется, места освобождаются, повторная отмена даёт 409", async () => {
    const free = (await api.seats("s-later")).filter((s) => !s.occupied)[0].id;
    const b = await api.book("s-later", [free], "k-cancel");
    expect(b.canCancel).toBe(true);
    const c = await api.cancelBooking(b.id);
    expect(c.status).toBe("CANCELLED");
    expect((await api.seats("s-later")).find((s) => s.id === free)!.occupied).toBe(false);
    expect((await fail(api.cancelBooking(b.id))).code).toBe("ALREADY_CANCELLED");
  });

  it("чужая бронь недоступна: 404, а не 403", async () => {
    const mine = (await api.myBookings("upcoming"))[0];
    await api.logout();
    await api.register("other@example.com", "password123");
    await api.login("other@example.com", "password123");
    expect((await fail(api.booking(mine.id))).status).toBe(404);
    expect((await fail(api.cancelBooking(mine.id))).status).toBe(404);
  });
});

describe("mock API: роли и менеджер", () => {
  it("покупатель не попадает в раздел менеджера (403)", async () => {
    expect((await fail(api.managerScreenings())).status).toBe(403);
  });

  it("менеджер: пересечение сеансов в зале даёт 409 HALL_OVERLAP со временем свободного слота", async () => {
    await api.logout(); await api.login("manager@cinematix.kg", "password123");
    const opts = await api.managerOptions();
    const existing = (await api.managerScreenings()).find((s) => s.hall.id === "h1")!;
    const clash = new Date(new Date(existing.startsAt).getTime() + 30 * 60_000).toISOString();
    const e = await fail(api.createScreening({ movieId: opts.movies[0].id, hallId: "h1", startsAt: clash, standardPriceCents: 800, premiumPriceCents: 1400 }));
    expect(e.code).toBe("HALL_OVERLAP");
    expect((e.details as { nextFreeAt: string }).nextFreeAt).toBeTruthy();
  });

  it("менеджер не может удалить сеанс, на который есть брони", async () => {
    expect((await fail(api.deleteScreening("s-later"))).code).toBe("SCREENING_HAS_BOOKINGS");
  });
});
