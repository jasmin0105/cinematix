import { request } from "./client";
import type * as T from "./types";

// Бэкенд отдаёт snake_case в /auth (cinema_id). Приводим к единому виду.
const normUser = (u: any): T.User => ({ id: String(u.id), email: u.email, role: u.role, cinemaId: (u.cinemaId ?? u.cinema_id ?? null) && String(u.cinemaId ?? u.cinema_id) });

export const api = {
  // --- аутентификация ---
  register: (email: string, password: string) =>
    request<{ user: any }>("POST", "/auth/register", { body: { email, password } }).then((r) => normUser(r.user)),
  login: (email: string, password: string) =>
    request<{ user: any }>("POST", "/auth/login", { body: { email, password } }).then((r) => normUser(r.user)),
  logout: () => request<void>("POST", "/auth/logout"),
  me: () => request<{ user: any }>("GET", "/auth/me").then((r) => normUser(r.user)),

  // --- публичный каталог ---
  cinemas: () => request<{ items: T.Cinema[] }>("GET", "/cinemas").then((r) => r.items),
  genres: () => request<{ items: T.Genre[] }>("GET", "/genres").then((r) => r.items),
  movies: (f: T.MovieFilters) =>
    request<{ items: T.Movie[] }>("GET", "/movies", { query: { ...f } }).then((r) => r.items),
  movie: (id: string) => request<T.MovieDetails>("GET", `/movies/${id}`),
  screening: (id: string) => request<{ screening: T.ScreeningInfo }>("GET", `/screenings/${id}`).then((r) => r.screening),
  seats: (id: string) => request<{ seats: T.Seat[] }>("GET", `/screenings/${id}/seats`).then((r) => r.seats),

  // --- бронирование ---
  // Idempotency-Key: если запрос повторится (двойной клик, обрыв сети), сервер вернёт ту же бронь.
  book: (screeningId: string, seatIds: string[], idempotencyKey: string) =>
    request<{ booking: T.Booking }>("POST", "/bookings", {
      body: { screeningId, seatIds },
      headers: { "Idempotency-Key": idempotencyKey },
    }).then((r) => r.booking),
  booking: (id: string) => request<{ booking: T.Booking }>("GET", `/bookings/${id}`).then((r) => r.booking),
  myBookings: (tab: "upcoming" | "past" | "cancelled") =>
    request<{ items: T.Booking[] }>("GET", "/me/bookings", { query: { tab } }).then((r) => r.items),
  cancelBooking: (id: string) => request<{ booking: T.Booking }>("POST", `/bookings/${id}/cancel`).then((r) => r.booking),

  // --- менеджер ---
  managerOptions: () => request<T.ManagerOptions>("GET", "/manager/options"),
  managerScreenings: () => request<{ items: T.ManagerScreening[] }>("GET", "/manager/screenings").then((r) => r.items),
  createScreening: (s: T.NewScreening) => request<{ screening: T.ManagerScreening }>("POST", "/manager/screenings", { body: s }),
  deleteScreening: (id: string) => request<void>("DELETE", `/manager/screenings/${id}`),
  screeningSales: (id: string) => request<T.ManagerSales>("GET", `/manager/screenings/${id}/tickets`),

  // --- администратор ---
  adminCinemas: () => request<{ items: T.Cinema[] }>("GET", "/admin/cinemas").then((r) => r.items),
  createCinema: (c: T.NewCinema) => request<{ cinema: T.Cinema }>("POST", "/admin/cinemas", { body: c }),
  setCinemaActive: (id: string, isActive: boolean) => request<{ cinema: T.Cinema }>("PATCH", `/admin/cinemas/${id}`, { body: { isActive } }),
};
