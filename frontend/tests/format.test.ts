import { describe, it, expect } from "vitest";
import { formatDay, formatMoney, formatTime, pluralTickets, totalFor, seatLabel } from "../src/lib/format";
import { initials, posterStyle } from "../src/lib/poster";

describe("format", () => {
  it("деньги в центах показываются в евро", () => {
    expect(formatMoney(1400)).toMatch(/14,00/);
    expect(formatMoney(1400)).toContain("€");
    expect(formatMoney(5)).toMatch(/0,05/);
  });
  it("время показывается в часовом поясе кинотеатра, а не браузера", () => {
    // 12:00 UTC = 18:00 в Бишкеке (UTC+6) = 17:00 в Алматы (UTC+5)
    expect(formatTime("2026-12-05T12:00:00Z", "Asia/Bishkek")).toBe("18:00");
    expect(formatTime("2026-12-05T12:00:00Z", "Asia/Almaty")).toBe("17:00");
  });
  it("день недели не сдвигается из-за часового пояса", () => {
    expect(formatDay("2026-12-05")).toMatch(/суббота/);
    expect(formatDay("2026-12-05")).toMatch(/5 декабря/);
  });
  it("склонение «место»", () => {
    expect([1, 2, 5, 11, 12, 21, 22, 25].map(pluralTickets)).toEqual(["1 место", "2 места", "5 мест", "11 мест", "12 мест", "21 место", "22 места", "25 мест"]);
  });
  it("итог считается по зонам", () => {
    expect(totalFor([{ zone: "STANDARD" }, { zone: "PREMIUM" }, { zone: "PREMIUM" }], 800, 1400)).toBe(3600);
    expect(totalFor([], 800, 1400)).toBe(0);
  });
  it("подпись места и обложка стабильны", () => {
    expect(seatLabel({ rowLabel: "D", number: 7 })).toBe("D7");
    expect(initials("Тихая гавань")).toBe("ТГ");
    expect(posterStyle("Тихая гавань")).toEqual(posterStyle("Тихая гавань"));
  });
});
