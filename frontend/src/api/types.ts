// Типы ответов API. Они же описаны словами в docs/API_CONTRACT.md.
// Деньги — всегда целые числа в центах. Время — ISO-строки в UTC.

export type Role = "CUSTOMER" | "MANAGER" | "ADMIN";
export type Zone = "STANDARD" | "PREMIUM";

export interface User { id: string; email: string; role: Role; cinemaId: string | null }

export interface Genre { id: string; name: string }
export interface Cinema { id: string; name: string; city: string; address?: string; timezone: string; isActive?: boolean }

export interface Movie {
  id: string;
  title: string;
  description: string;
  durationMin: number;
  ageRating: string;
  genres: Genre[];
  status: "now_showing" | "coming_soon";
  releaseDate: string;            // YYYY-MM-DD
  minPriceCents: number | null;   // «цена от» среди будущих сеансов
}

export interface ScheduleScreening { id: string; startsAt: string; hallName: string; minPriceCents: number }
export interface ScheduleDay { date: string; screenings: ScheduleScreening[] }
export interface ScheduleCinema { cinema: Cinema; days: ScheduleDay[] }
export interface MovieDetails { movie: Movie; schedule: ScheduleCinema[] }

export interface ScreeningInfo {
  id: string;
  startsAt: string;
  endsAt: string;
  standardPriceCents: number;
  premiumPriceCents: number;
  movie: { id: string; title: string; durationMin: number; ageRating: string };
  cinema: Cinema;
  hall: { id: string; name: string };
}

export interface Seat { id: string; rowLabel: string; number: number; zone: Zone; occupied: boolean }

export interface Ticket { id: string; rowLabel: string; number: number; zone: Zone; priceCents: number }

export interface Booking {
  id: string;
  status: "CONFIRMED" | "CANCELLED";
  createdAt: string;
  cancelledAt: string | null;
  totalCents: number;
  cancelDeadline: string;   // starts_at - 30 минут
  canCancel: boolean;       // подсказка для UI; решение всегда принимает сервер
  screening: { id: string; startsAt: string; movieTitle: string; cinemaName: string; cinemaTimezone: string; hallName: string };
  tickets: Ticket[];
}

export interface ManagerScreening {
  id: string; startsAt: string; endsAt: string;
  movie: { id: string; title: string };
  hall: { id: string; name: string };
  standardPriceCents: number; premiumPriceCents: number;
  soldCount: number; capacity: number;
}
export interface ManagerOptions {
  cinema: Cinema;
  movies: { id: string; title: string; durationMin: number }[];
  halls: { id: string; name: string; capacity: number }[];
}
export interface ManagerTicketRow { ticketId: string; seat: string; priceCents: number; customerEmail: string; status: "ACTIVE" | "CANCELLED" }
export interface ManagerSales { tickets: ManagerTicketRow[]; totalCents: number }

export interface NewScreening { movieId: string; hallId: string; startsAt: string; standardPriceCents: number; premiumPriceCents: number }
export interface NewCinema { name: string; city: string; address: string; timezone: string }

export interface MovieFilters { q?: string; cinemaId?: string; date?: string; genreId?: string; status?: "now_showing" | "coming_soon" }
