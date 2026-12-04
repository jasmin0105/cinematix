// Форматирование денег и времени. Деньги храним в центах, время в UTC —
// на экране переводим в евро и в часовой пояс кинотеатра.

const money = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "EUR" });
export const formatMoney = (cents: number) => money.format(cents / 100);

export const formatTime = (iso: string, tz: string) =>
  new Intl.DateTimeFormat("ru-RU", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export const formatDateTime = (iso: string, tz: string) =>
  new Intl.DateTimeFormat("ru-RU", { timeZone: tz, weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

// 'YYYY-MM-DD' -> «пятница, 5 декабря». Дату разбираем вручную как UTC, чтобы часовой пояс браузера не сдвинул день.
export const formatDay = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Intl.DateTimeFormat("ru-RU", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(Date.UTC(y, m - 1, d)));
};

export const formatDuration = (min: number) => `${Math.floor(min / 60)} ч ${String(min % 60).padStart(2, "0")} мин`;

export const seatLabel = (s: { rowLabel: string; number: number }) => `${s.rowLabel}${s.number}`;

// Подсказка итоговой суммы при выборе мест. Окончательную цену всегда считает сервер.
export function totalFor(seats: { zone: "STANDARD" | "PREMIUM" }[], standard: number, premium: number) {
  return seats.reduce((sum, s) => sum + (s.zone === "PREMIUM" ? premium : standard), 0);
}

export const pluralTickets = (n: number) => {
  const m10 = n % 10, m100 = n % 100;
  const word = m10 === 1 && m100 !== 11 ? "место" : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? "места" : "мест";
  return `${n} ${word}`;
};
