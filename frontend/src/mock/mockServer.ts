// Mock-сервер для демонстрации интерфейса без backend.
// Включается командой `npm run dev:mock`. Подменяет window.fetch для путей /api/v1/*
// и реализует контракт из docs/API_CONTRACT.md: те же пути, коды и формы ответов.
// Данные хранятся в localStorage, поэтому после перезагрузки страницы вход и брони остаются.

import type { Booking, Cinema, Genre, Movie, Role, Zone } from "../api/types";

interface MUser { id: string; email: string; password: string; role: Role; cinemaId: string | null }
interface MMovie { id: string; title: string; description: string; durationMin: number; ageRating: string; genreIds: string[]; releaseDate: string }
interface MHall { id: string; cinemaId: string; name: string; rows: { label: string; seats: number; zone: Zone }[] }
interface MScreening { id: string; cinemaId: string; hallId: string; movieId: string; startsAt: string; blockedUntil: string; standard: number; premium: number; seed: number }
interface MBooking { id: string; userId: string; screeningId: string; status: "CONFIRMED" | "CANCELLED"; createdAt: string; cancelledAt: string | null; tickets: { id: string; seatId: string; priceCents: number }[]; idemKey: string | null }
interface State { seedDate: string; users: MUser[]; cinemas: (Cinema & { isActive: boolean })[]; screenings: MScreening[]; bookings: MBooking[]; sessionUserId: string | null; nextId: number }

const KEY = "cinematix_mock_v1";
const TZ_OFFSET: Record<string, number> = { "Asia/Bishkek": 6, "Asia/Almaty": 5 };
const MIN = 60_000;

const GENRES: Genre[] = [
  { id: "g1", name: "Драма" }, { id: "g2", name: "Фантастика" }, { id: "g3", name: "Триллер" },
  { id: "g4", name: "Комедия" }, { id: "g5", name: "Приключения" }, { id: "g6", name: "Ужасы" },
];
const day = (n: number) => new Date(Date.now() + n * 86400_000).toISOString().slice(0, 10);
const MOVIES: MMovie[] = [
  { id: "m1", title: "Тихая гавань", description: "Рыбак возвращается в родной посёлок и находит дневник отца, который меняет всё, что он знал о своей семье.", durationMin: 118, ageRating: "12+", genreIds: ["g1"], releaseDate: "2026-10-01" },
  { id: "m2", title: "Последний рейс на Марс", description: "Экипаж грузового корабля получает сигнал бедствия с планеты, на которой никто не должен был остаться.", durationMin: 134, ageRating: "12+", genreIds: ["g2", "g5"], releaseDate: "2026-11-14" },
  { id: "m3", title: "Город без теней", description: "Следователь расследует серию исчезновений в городе, где ночью гаснут все фонари.", durationMin: 107, ageRating: "16+", genreIds: ["g3"], releaseDate: "2026-11-20" },
  { id: "m4", title: "Весна в Бишкеке", description: "Две подруги открывают кофейню на проспекте Чуй и спорят из-за всего, кроме главного.", durationMin: 96, ageRating: "6+", genreIds: ["g4", "g1"], releaseDate: "2026-11-27" },
  { id: "m5", title: "Хранители ледника", description: "Группа учёных и проводник из Тянь-Шаня идут к леднику, который тает быстрее, чем предсказывали карты.", durationMin: 112, ageRating: "6+", genreIds: ["g5"], releaseDate: "2026-11-05" },
  { id: "m6", title: "Шёпот старого дома", description: "Семья переезжает в особняк, где стены повторяют то, что говорилось в них много лет назад.", durationMin: 101, ageRating: "18+", genreIds: ["g6", "g3"], releaseDate: "2026-11-25" },
  { id: "m7", title: "Золотая тропа", description: "Приключенческая сага о караване, пересекающем горы по маршруту, которого нет на картах.", durationMin: 140, ageRating: "12+", genreIds: ["g5", "g1"], releaseDate: day(20) },
  { id: "m8", title: "Номад", description: "Музыкант ищет мелодию, которую когда-то пела ему бабушка.", durationMin: 99, ageRating: "6+", genreIds: ["g1"], releaseDate: day(34) },
];
const rows = (spec: [string, number, Zone][]) => spec.map(([label, seats, zone]) => ({ label, seats, zone }));
const HALLS: MHall[] = [
  { id: "h1", cinemaId: "c1", name: "Зал 1", rows: rows([["A", 10, "STANDARD"], ["B", 10, "STANDARD"], ["C", 10, "STANDARD"], ["D", 10, "STANDARD"], ["E", 10, "STANDARD"], ["F", 10, "STANDARD"], ["G", 10, "PREMIUM"], ["H", 10, "PREMIUM"]]) },
  { id: "h2", cinemaId: "c1", name: "Зал 2 (малый)", rows: rows([["A", 8, "STANDARD"], ["B", 8, "STANDARD"], ["C", 8, "STANDARD"], ["D", 8, "PREMIUM"], ["E", 8, "PREMIUM"]]) },
  { id: "h3", cinemaId: "c1", name: "Зал 3 (мини)", rows: rows([["A", 6, "STANDARD"], ["B", 6, "STANDARD"], ["C", 6, "PREMIUM"]]) },
  { id: "h4", cinemaId: "c2", name: "Большой зал", rows: rows([["A", 12, "STANDARD"], ["B", 12, "STANDARD"], ["C", 12, "STANDARD"], ["D", 12, "STANDARD"], ["E", 12, "STANDARD"], ["F", 12, "STANDARD"], ["G", 12, "PREMIUM"], ["H", 12, "PREMIUM"]]) },
];

// ---------- состояние ----------
const todayLocal = () => day(0);
let state: State;

function localToUtc(ymd: string, hhmm: string, tz: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const [y, mo, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h - (TZ_OFFSET[tz] ?? 0), m)).toISOString();
}
const movieById = (id: string) => MOVIES.find((m) => m.id === id)!;
const hallById = (id: string) => HALLS.find((h) => h.id === id)!;
const cinemaById = (id: string) => state.cinemas.find((c) => c.id === id)!;
const nid = (p: string) => `${p}${state.nextId++}`;

function seedState(): State {
  const s: State = {
    seedDate: todayLocal(),
    nextId: 100,
    sessionUserId: null,
    users: [
      { id: "u1", email: "demo@cinematix.kg", password: "password123", role: "CUSTOMER", cinemaId: null },
      { id: "u2", email: "manager@cinematix.kg", password: "password123", role: "MANAGER", cinemaId: "c1" },
      { id: "u3", email: "admin@cinematix.kg", password: "password123", role: "ADMIN", cinemaId: null },
    ],
    cinemas: [
      { id: "c1", name: "CinemaTix Центр", city: "Бишкек", address: "пр. Чуй, 120", timezone: "Asia/Bishkek", isActive: true },
      { id: "c2", name: "CinemaTix Алатоо", city: "Алматы", address: "ул. Абая, 44", timezone: "Asia/Almaty", isActive: true },
    ],
    screenings: [],
    bookings: [],
  };
  const slots = ["11:00", "14:00", "17:30", "20:30"];
  const nowShowing = MOVIES.filter((m) => m.releaseDate <= day(0));
  let k = 0;
  for (const hall of HALLS.filter((h) => h.id !== "h3")) {
    const cinema = s.cinemas.find((c) => c.id === hall.cinemaId)!;
    for (let d = -2; d <= 7; d++) {
      slots.forEach((slot, i) => {
        const movie = nowShowing[(k + i + d + 20 + hall.id.charCodeAt(1)) % nowShowing.length];
        const startsAt = localToUtc(day(d), slot, cinema.timezone);
        const blocked = new Date(new Date(startsAt).getTime() + (movie.durationMin + 15) * MIN).toISOString();
        s.screenings.push({ id: `s${s.screenings.length + 1}`, cinemaId: cinema.id, hallId: hall.id, movieId: movie.id, startsAt, blockedUntil: blocked, standard: 800 + ((k + i) % 3) * 200, premium: 1400 + ((k + i) % 3) * 200, seed: s.screenings.length + 7 });
      });
      k++;
    }
  }
  // Мини-зал: сеанс, который начнётся через 25 минут (для демонстрации «отмена уже невозможна»), и обычный через 3 дня.
  const soon = new Date(Date.now() + 25 * MIN).toISOString();
  const soonScr: MScreening = { id: "s-soon", cinemaId: "c1", hallId: "h3", movieId: "m1", startsAt: soon, blockedUntil: new Date(Date.now() + (25 + 133) * MIN).toISOString(), standard: 900, premium: 1500, seed: 3 };
  const later: MScreening = { id: "s-later", cinemaId: "c1", hallId: "h3", movieId: "m5", startsAt: localToUtc(day(3), "19:00", "Asia/Bishkek"), blockedUntil: localToUtc(day(3), "21:07", "Asia/Bishkek"), standard: 900, premium: 1500, seed: 5 };
  s.screenings.push(soonScr, later);
  // Демо-брони для demo@: предстоящая (можно отменить), та, что скоро начнётся (нельзя), и прошедшая.
  let seedBookingNo = 0;
  const mk = (screeningId: string, seatIds: string[], status: "CONFIRMED" | "CANCELLED" = "CONFIRMED"): MBooking => {
    const scr = s.screenings.find((x) => x.id === screeningId)!;
    const n = ++seedBookingNo; // отдельный счётчик: id не должны совпадать, даже если брони создаются в одном вызове push
    return { id: `b${n}`, userId: "u1", screeningId, status, createdAt: new Date(Date.now() - 3600_000).toISOString(), cancelledAt: status === "CANCELLED" ? new Date().toISOString() : null, idemKey: null,
      tickets: seatIds.map((seatId, i) => ({ id: `t${n}-${i}`, seatId, priceCents: seatId.includes("-C") || seatId.includes("-G") || seatId.includes("-H") ? scr.premium : scr.standard })) };
  };
  s.bookings.push(mk("s-later", ["h3-A3", "h3-A4"]), mk("s-soon", ["h3-B2"]));
  const past = s.screenings.find((x) => x.hallId === "h1" && new Date(x.startsAt) < new Date(Date.now() - 3600_000))!;
  s.bookings.push(mk(past.id, ["h1-D5", "h1-D6"]));
  const future = s.screenings.find((x) => x.hallId === "h2" && new Date(x.startsAt) > new Date(Date.now() + 2 * 86400_000))!;
  s.bookings.push(mk(future.id, ["h2-B1"], "CANCELLED"));
  return s;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as State;
      if (parsed.seedDate === todayLocal()) { state = parsed; return; }
    }
  } catch { /* ignore */ }
  state = seedState();
  save();
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } };

// ---------- вспомогательное ----------
class HttpError extends Error { constructor(public status: number, public code: string, message: string, public details: unknown = null) { super(message); } }
const rng = (seed: number) => { let x = seed * 9301 + 49297; return () => ((x = (x * 9301 + 49297) % 233280) / 233280); };

function seatsOf(hallId: string) {
  return hallById(hallId).rows.flatMap((r) => Array.from({ length: r.seats }, (_, i) => ({ id: `${hallId}-${r.label}${i + 1}`, rowLabel: r.label, number: i + 1, zone: r.zone })));
}
function occupiedSet(scr: MScreening) {
  const set = new Set<string>();
  const r = rng(scr.seed);
  for (const s of seatsOf(scr.hallId)) if (r() < 0.22) set.add(s.id); // «фоновые» проданные места
  for (const b of state.bookings) if (b.screeningId === scr.id && b.status === "CONFIRMED") b.tickets.forEach((t) => set.add(t.seatId));
  return set;
}
const isFuture = (s: MScreening) => new Date(s.startsAt).getTime() > Date.now();
const localDate = (iso: string, tz: string) => new Date(new Date(iso).getTime() + (TZ_OFFSET[tz] ?? 0) * 3600_000).toISOString().slice(0, 10);
const publicCinema = (c: Cinema & { isActive: boolean }): Cinema => ({ id: c.id, name: c.name, city: c.city, address: c.address, timezone: c.timezone });

function movieDto(m: MMovie, scrs: MScreening[]): Movie {
  const prices = scrs.map((s) => s.standard);
  return {
    id: m.id, title: m.title, description: m.description, durationMin: m.durationMin, ageRating: m.ageRating,
    genres: GENRES.filter((g) => m.genreIds.includes(g.id)), releaseDate: m.releaseDate,
    status: m.releaseDate > day(0) ? "coming_soon" : "now_showing",
    minPriceCents: prices.length ? Math.min(...prices) : null,
  };
}
function bookingDto(b: MBooking): Booking {
  const scr = state.screenings.find((s) => s.id === b.screeningId)!;
  const cinema = cinemaById(scr.cinemaId);
  const seats = new Map(seatsOf(scr.hallId).map((s) => [s.id, s]));
  const deadline = new Date(new Date(scr.startsAt).getTime() - 30 * MIN);
  return {
    id: b.id, status: b.status, createdAt: b.createdAt, cancelledAt: b.cancelledAt,
    totalCents: b.tickets.reduce((a, t) => a + t.priceCents, 0),
    cancelDeadline: deadline.toISOString(),
    canCancel: b.status === "CONFIRMED" && Date.now() <= deadline.getTime(),
    screening: { id: scr.id, startsAt: scr.startsAt, movieTitle: movieById(scr.movieId).title, cinemaName: cinema.name, cinemaTimezone: cinema.timezone, hallName: hallById(scr.hallId).name },
    tickets: b.tickets.map((t) => { const s = seats.get(t.seatId)!; return { id: t.id, rowLabel: s.rowLabel, number: s.number, zone: s.zone, priceCents: t.priceCents }; }),
  };
}

function currentUser() { return state.users.find((u) => u.id === state.sessionUserId) ?? null; }
function requireUser(...roles: Role[]) {
  const u = currentUser();
  if (!u) throw new HttpError(401, "UNAUTHENTICATED", "Нужно войти в систему");
  if (roles.length && !roles.includes(u.role)) throw new HttpError(403, "FORBIDDEN", "Недостаточно прав");
  return u;
}
const userDto = (u: MUser) => ({ id: u.id, email: u.email, role: u.role, cinemaId: u.cinemaId });

// ---------- маршруты ----------
type Ctx = { method: string; path: string; query: URLSearchParams; body: any; headers: Headers };
type Out = { status: number; body?: unknown };
const ok = (body: unknown, status = 200): Out => ({ status, body });

function route(c: Ctx): Out {
  const { method: m, path: p, query: q, body } = c;
  let g: RegExpMatchArray | null;

  // --- auth ---
  if (m === "POST" && p === "/auth/register") {
    const email = String(body?.email ?? "").trim(), password = String(body?.password ?? "");
    const details: Record<string, string[]> = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) details.email = ["Введите корректный email"];
    if (password.length < 8) details.password = ["Пароль должен быть не короче 8 символов"];
    if (Object.keys(details).length) throw new HttpError(400, "VALIDATION_ERROR", "Неверные данные", details);
    if (state.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) throw new HttpError(409, "EMAIL_TAKEN", "Этот email уже зарегистрирован");
    const u: MUser = { id: nid("u"), email, password, role: "CUSTOMER", cinemaId: null };
    state.users.push(u); save();
    return ok({ user: userDto(u) }, 201);
  }
  if (m === "POST" && p === "/auth/login") {
    const u = state.users.find((x) => x.email.toLowerCase() === String(body?.email ?? "").toLowerCase());
    if (!u || u.password !== body?.password) throw new HttpError(401, "INVALID_CREDENTIALS", "Неверный email или пароль");
    state.sessionUserId = u.id; save();
    return ok({ user: userDto(u) });
  }
  if (m === "POST" && p === "/auth/logout") { state.sessionUserId = null; save(); return { status: 204 }; }
  if (m === "GET" && p === "/auth/me") return ok({ user: userDto(requireUser()) });

  // --- каталог ---
  if (m === "GET" && p === "/cinemas") return ok({ items: state.cinemas.filter((x) => x.isActive).map(publicCinema) });
  if (m === "GET" && p === "/genres") return ok({ items: GENRES });
  if (m === "GET" && p === "/movies") {
    const text = (q.get("q") ?? "").trim().toLowerCase(), cinemaId = q.get("cinemaId"), date = q.get("date"), genreId = q.get("genreId"), status = q.get("status");
    const activeIds = new Set(state.cinemas.filter((x) => x.isActive).map((x) => x.id));
    const items = MOVIES.filter((mv) => {
      if (text && !mv.title.toLowerCase().includes(text)) return false;
      if (genreId && !mv.genreIds.includes(genreId)) return false;
      return true;
    }).map((mv) => {
      const scrs = state.screenings.filter((s) => s.movieId === mv.id && isFuture(s) && activeIds.has(s.cinemaId) &&
        (!cinemaId || s.cinemaId === cinemaId) && (!date || localDate(s.startsAt, cinemaById(s.cinemaId).timezone) === date));
      return { mv, scrs };
    }).filter(({ mv, scrs }) => {
      const dto = movieDto(mv, scrs);
      if (status === "now_showing") return scrs.length > 0;
      if (status === "coming_soon") return dto.status === "coming_soon";
      return scrs.length > 0 || dto.status === "coming_soon";
    }).map(({ mv, scrs }) => movieDto(mv, scrs));
    return ok({ items });
  }
  if (m === "GET" && (g = p.match(/^\/movies\/(\w+)$/))) {
    const mv = MOVIES.find((x) => x.id === g![1]);
    if (!mv) throw new HttpError(404, "NOT_FOUND", "Фильм не найден");
    const scrs = state.screenings.filter((s) => s.movieId === mv.id && isFuture(s) && cinemaById(s.cinemaId).isActive);
    const schedule = state.cinemas.filter((c) => c.isActive).map((cinema) => {
      const days = new Map<string, MScreening[]>();
      scrs.filter((s) => s.cinemaId === cinema.id).sort((a, b) => a.startsAt.localeCompare(b.startsAt)).forEach((s) => {
        const d = localDate(s.startsAt, cinema.timezone); days.set(d, [...(days.get(d) ?? []), s]);
      });
      return { cinema: publicCinema(cinema), days: [...days].map(([date, list]) => ({ date, screenings: list.map((s) => ({ id: s.id, startsAt: s.startsAt, hallName: hallById(s.hallId).name, minPriceCents: s.standard })) })) };
    }).filter((x) => x.days.length);
    return ok({ movie: movieDto(mv, scrs), schedule });
  }
  if (m === "GET" && (g = p.match(/^\/screenings\/(\w[\w-]*)$/))) {
    const s = state.screenings.find((x) => x.id === g![1]);
    if (!s) throw new HttpError(404, "NOT_FOUND", "Сеанс не найден");
    const mv = movieById(s.movieId);
    return ok({ screening: { id: s.id, startsAt: s.startsAt, endsAt: new Date(new Date(s.startsAt).getTime() + mv.durationMin * MIN).toISOString(), standardPriceCents: s.standard, premiumPriceCents: s.premium,
      movie: { id: mv.id, title: mv.title, durationMin: mv.durationMin, ageRating: mv.ageRating }, cinema: publicCinema(cinemaById(s.cinemaId)), hall: { id: s.hallId, name: hallById(s.hallId).name } } });
  }
  if (m === "GET" && (g = p.match(/^\/screenings\/(\w[\w-]*)\/seats$/))) {
    const s = state.screenings.find((x) => x.id === g![1]);
    if (!s) throw new HttpError(404, "NOT_FOUND", "Сеанс не найден");
    const occ = occupiedSet(s);
    return ok({ seats: seatsOf(s.hallId).map((x) => ({ ...x, occupied: occ.has(x.id) })) });
  }

  // --- бронирование ---
  if (m === "POST" && p === "/bookings") {
    const u = requireUser();
    const scr = state.screenings.find((x) => x.id === String(body?.screeningId));
    if (!scr) throw new HttpError(404, "NOT_FOUND", "Сеанс не найден");
    const idem = c.headers.get("Idempotency-Key");
    if (idem) { const prev = state.bookings.find((b) => b.userId === u.id && b.idemKey === idem); if (prev) return ok({ booking: bookingDto(prev) }, 201); }
    const seatIds: string[] = Array.isArray(body?.seatIds) ? [...new Set<string>(body.seatIds)] : [];
    if (seatIds.length < 1) throw new HttpError(400, "VALIDATION_ERROR", "Выберите хотя бы одно место");
    if (seatIds.length > 10) throw new HttpError(422, "TOO_MANY_SEATS", "За одну бронь можно взять не больше 10 мест");
    if (!isFuture(scr)) throw new HttpError(422, "SCREENING_STARTED", "Сеанс уже начался");
    const all = new Map(seatsOf(scr.hallId).map((x) => [x.id, x]));
    if (seatIds.some((id) => !all.has(id))) throw new HttpError(422, "INVALID_SEAT", "Такого места нет в этом зале");
    const occ = occupiedSet(scr);
    const taken = seatIds.filter((id) => occ.has(id));
    // Всё или ничего: если хоть одно место занято, не продаём ни одного.
    if (taken.length) throw new HttpError(409, "SEAT_UNAVAILABLE", "Некоторые места уже заняты", { unavailableSeatIds: taken });
    const b: MBooking = { id: nid("b"), userId: u.id, screeningId: scr.id, status: "CONFIRMED", createdAt: new Date().toISOString(), cancelledAt: null, idemKey: idem,
      tickets: seatIds.map((id) => ({ id: nid("t"), seatId: id, priceCents: all.get(id)!.zone === "PREMIUM" ? scr.premium : scr.standard })) };
    state.bookings.push(b); save();
    return ok({ booking: bookingDto(b) }, 201);
  }
  if (m === "GET" && p === "/me/bookings") {
    const u = requireUser(); const tab = q.get("tab") ?? "upcoming";
    const list = state.bookings.filter((b) => b.userId === u.id).filter((b) => {
      const start = new Date(state.screenings.find((s) => s.id === b.screeningId)!.startsAt).getTime();
      if (tab === "cancelled") return b.status === "CANCELLED";
      return b.status === "CONFIRMED" && (tab === "upcoming" ? start > Date.now() : start <= Date.now());
    }).map(bookingDto);
    list.sort((a, b) => tab === "upcoming" ? a.screening.startsAt.localeCompare(b.screening.startsAt) : b.screening.startsAt.localeCompare(a.screening.startsAt));
    return ok({ items: list });
  }
  if (m === "GET" && (g = p.match(/^\/bookings\/(\w+)$/))) {
    const u = requireUser(); const b = state.bookings.find((x) => x.id === g![1] && x.userId === u.id);
    if (!b) throw new HttpError(404, "NOT_FOUND", "Бронь не найдена"); // чужая бронь тоже 404
    return ok({ booking: bookingDto(b) });
  }
  if (m === "POST" && (g = p.match(/^\/bookings\/(\w+)\/cancel$/))) {
    const u = requireUser(); const b = state.bookings.find((x) => x.id === g![1] && x.userId === u.id);
    if (!b) throw new HttpError(404, "NOT_FOUND", "Бронь не найдена");
    if (b.status === "CANCELLED") throw new HttpError(409, "ALREADY_CANCELLED", "Бронь уже отменена");
    if (!bookingDto(b).canCancel) throw new HttpError(409, "CANCEL_DEADLINE_PASSED", "Отмена возможна не позже чем за 30 минут до начала сеанса");
    b.status = "CANCELLED"; b.cancelledAt = new Date().toISOString(); save();
    return ok({ booking: bookingDto(b) });
  }

  // --- менеджер ---
  if (p.startsWith("/manager")) {
    const u = requireUser("MANAGER"); const cinemaId = u.cinemaId!;
    if (m === "GET" && p === "/manager/options") {
      return ok({ cinema: publicCinema(cinemaById(cinemaId)), movies: MOVIES.filter((x) => x.releaseDate <= day(7)).map((x) => ({ id: x.id, title: x.title, durationMin: x.durationMin })),
        halls: HALLS.filter((h) => h.cinemaId === cinemaId).map((h) => ({ id: h.id, name: h.name, capacity: seatsOf(h.id).length })) });
    }
    const dto = (s: MScreening) => ({ id: s.id, startsAt: s.startsAt, endsAt: new Date(new Date(s.startsAt).getTime() + movieById(s.movieId).durationMin * MIN).toISOString(),
      movie: { id: s.movieId, title: movieById(s.movieId).title }, hall: { id: s.hallId, name: hallById(s.hallId).name }, standardPriceCents: s.standard, premiumPriceCents: s.premium,
      soldCount: state.bookings.filter((b) => b.screeningId === s.id && b.status === "CONFIRMED").reduce((a, b) => a + b.tickets.length, 0), capacity: seatsOf(s.hallId).length });
    if (m === "GET" && p === "/manager/screenings") {
      return ok({ items: state.screenings.filter((s) => s.cinemaId === cinemaId && isFuture(s)).sort((a, b) => a.startsAt.localeCompare(b.startsAt)).map(dto) });
    }
    if (m === "POST" && p === "/manager/screenings") {
      const hall = HALLS.find((h) => h.id === body?.hallId && h.cinemaId === cinemaId);
      const mv = MOVIES.find((x) => x.id === body?.movieId);
      if (!hall || !mv) throw new HttpError(422, "INVALID_REFERENCE", "Зал или фильм не принадлежит вашему кинотеатру");
      const start = new Date(body?.startsAt);
      if (isNaN(+start)) throw new HttpError(400, "VALIDATION_ERROR", "Укажите дату и время начала");
      if (start.getTime() <= Date.now()) throw new HttpError(422, "STARTS_IN_PAST", "Начало сеанса должно быть в будущем");
      const std = Number(body?.standardPriceCents), prem = Number(body?.premiumPriceCents);
      if (![std, prem].every((n) => Number.isInteger(n) && n > 0)) throw new HttpError(400, "VALIDATION_ERROR", "Цены должны быть положительными числами");
      const blockedUntil = new Date(start.getTime() + (mv.durationMin + 15) * MIN);
      const clash = state.screenings.filter((s) => s.hallId === hall.id && new Date(s.startsAt) < blockedUntil && new Date(s.blockedUntil) > start).sort((a, b) => b.blockedUntil.localeCompare(a.blockedUntil))[0];
      if (clash) throw new HttpError(409, "HALL_OVERLAP", "В это время зал занят другим сеансом (с учётом 15 минут на уборку)", { nextFreeAt: clash.blockedUntil });
      const s: MScreening = { id: nid("s"), cinemaId, hallId: hall.id, movieId: mv.id, startsAt: start.toISOString(), blockedUntil: blockedUntil.toISOString(), standard: std, premium: prem, seed: state.nextId };
      state.screenings.push(s); save();
      return ok({ screening: dto(s) }, 201);
    }
    if (m === "DELETE" && (g = p.match(/^\/manager\/screenings\/([\w-]+)$/))) {
      const s = state.screenings.find((x) => x.id === g![1] && x.cinemaId === cinemaId);
      if (!s) throw new HttpError(404, "NOT_FOUND", "Сеанс не найден");
      if (state.bookings.some((b) => b.screeningId === s.id)) throw new HttpError(409, "SCREENING_HAS_BOOKINGS", "Нельзя удалить сеанс, на который есть брони");
      state.screenings = state.screenings.filter((x) => x.id !== s.id); save();
      return { status: 204 };
    }
    if (m === "GET" && (g = p.match(/^\/manager\/screenings\/([\w-]+)\/tickets$/))) {
      const s = state.screenings.find((x) => x.id === g![1] && x.cinemaId === cinemaId);
      if (!s) throw new HttpError(404, "NOT_FOUND", "Сеанс не найден");
      const seats = new Map(seatsOf(s.hallId).map((x) => [x.id, x]));
      const tickets = state.bookings.filter((b) => b.screeningId === s.id).flatMap((b) => b.tickets.map((t) => ({
        ticketId: t.id, seat: `${seats.get(t.seatId)!.rowLabel}${seats.get(t.seatId)!.number}`, priceCents: t.priceCents,
        customerEmail: state.users.find((x) => x.id === b.userId)?.email ?? "—", status: b.status === "CONFIRMED" ? "ACTIVE" as const : "CANCELLED" as const })));
      return ok({ tickets, totalCents: tickets.filter((t) => t.status === "ACTIVE").reduce((a, t) => a + t.priceCents, 0) });
    }
  }

  // --- администратор ---
  if (p.startsWith("/admin")) {
    requireUser("ADMIN");
    if (m === "GET" && p === "/admin/cinemas") return ok({ items: state.cinemas });
    if (m === "POST" && p === "/admin/cinemas") {
      const name = String(body?.name ?? "").trim(), city = String(body?.city ?? "").trim(), tz = String(body?.timezone ?? "").trim();
      if (!name || !city || !tz) throw new HttpError(400, "VALIDATION_ERROR", "Заполните название, город и часовой пояс");
      const cinema = { id: nid("c"), name, city, address: String(body?.address ?? ""), timezone: tz, isActive: true };
      state.cinemas.push(cinema); save();
      return ok({ cinema }, 201);
    }
    if (m === "PATCH" && (g = p.match(/^\/admin\/cinemas\/(\w+)$/))) {
      const cinema = state.cinemas.find((x) => x.id === g![1]);
      if (!cinema) throw new HttpError(404, "NOT_FOUND", "Кинотеатр не найден");
      cinema.isActive = Boolean(body?.isActive); save();
      return ok({ cinema });
    }
  }
  throw new HttpError(404, "NOT_FOUND", "Маршрут не найден");
}

// ---------- подмена fetch ----------
export function installMock() {
  load();
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" || input instanceof URL ? input.toString() : input.url, window.location.origin);
    if (!url.pathname.startsWith("/api/v1")) return realFetch(input, init);
    if (import.meta.env.MODE !== "test") await new Promise((r) => setTimeout(r, 180 + Math.random() * 200)); // имитация задержки сети
    const headers = new Headers(init?.headers);
    let body: unknown = undefined;
    try { body = init?.body ? JSON.parse(String(init.body)) : undefined; } catch { /* ignore */ }
    try {
      const out = route({ method: (init?.method ?? "GET").toUpperCase(), path: url.pathname.slice("/api/v1".length), query: url.searchParams, body, headers });
      return new Response(out.status === 204 ? null : JSON.stringify(out.body), { status: out.status, headers: { "Content-Type": "application/json" } });
    } catch (e) {
      if (e instanceof HttpError) return new Response(JSON.stringify({ error: { code: e.code, message: e.message, details: e.details } }), { status: e.status, headers: { "Content-Type": "application/json" } });
      console.error(e);
      return new Response(JSON.stringify({ error: { code: "INTERNAL", message: "Ошибка mock-сервера", details: null } }), { status: 500 });
    }
  };
  console.info("%cCinemaTix: mock-режим включён (данные в localStorage)", "color:#e8b04b");
}

export const MOCK_ACCOUNTS = [
  { role: "Покупатель", email: "demo@cinematix.kg", password: "password123" },
  { role: "Менеджер", email: "manager@cinematix.kg", password: "password123" },
  { role: "Админ", email: "admin@cinematix.kg", password: "password123" },
];
