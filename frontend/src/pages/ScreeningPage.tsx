import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/endpoints";
import { ApiError } from "../api/client";
import type { Seat } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { SeatMap } from "../components/SeatMap";
import { Badge, ErrorBox, Spinner } from "../components/ui";
import { formatDateTime, formatDuration, formatMoney, pluralTickets, seatLabel, totalFor } from "../lib/format";

const MAX_SEATS = 10;

export function ScreeningPage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  // Ключ идемпотентности: один на попытку. Если запрос повторится (двойной клик, обрыв сети), сервер вернёт ту же бронь.
  const idemKey = useRef<string>(crypto.randomUUID());

  const info = useQuery({ queryKey: ["screening", id], queryFn: () => api.screening(id) });
  const seatsQ = useQuery({ queryKey: ["seats", id], queryFn: () => api.seats(id), refetchInterval: 20_000 });

  const chosen = useMemo(() => (seatsQ.data ?? []).filter((s) => selected.has(s.id)), [seatsQ.data, selected]);
  const total = info.data ? totalFor(chosen, info.data.standardPriceCents, info.data.premiumPriceCents) : 0;

  const book = useMutation({
    mutationFn: () => api.book(id, [...selected], idemKey.current),
    onSuccess: (b) => { qc.invalidateQueries({ queryKey: ["seats", id] }); qc.invalidateQueries({ queryKey: ["my-bookings"] }); nav(`/bookings/${b.id}`, { state: { justBooked: true } }); },
    onError: (e) => {
      if (e instanceof ApiError && e.code === "SEAT_UNAVAILABLE") {
        // Кто-то купил место раньше. Убираем занятые из выбора, обновляем схему, просим выбрать другие.
        const gone = new Set<string>(((e.details as { unavailableSeatIds?: string[] })?.unavailableSeatIds) ?? []);
        const names = (seatsQ.data ?? []).filter((s) => gone.has(s.id)).map(seatLabel).join(", ");
        setSelected((prev) => new Set([...prev].filter((x) => !gone.has(x))));
        setNotice(`Места ${names || "из вашего выбора"} уже заняты. Ничего не списано. Выберите другие места.`);
        idemKey.current = crypto.randomUUID();
        seatsQ.refetch();
      } else if (e instanceof ApiError && e.status === 401) {
        nav(`/login?next=${encodeURIComponent(`/screenings/${id}`)}`);
      }
    },
  });

  const toggle = (s: Seat) => {
    setNotice(null); book.reset();
    idemKey.current = crypto.randomUUID(); // выбор изменился — это уже другой запрос
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(s.id)) n.delete(s.id);
      else if (n.size >= MAX_SEATS) setNotice(`За одну бронь можно взять не больше ${MAX_SEATS} мест.`);
      else n.add(s.id);
      return n;
    });
  };

  if (info.isPending || seatsQ.isPending) return <div className="container"><Spinner /></div>;
  if (info.isError) return <div className="container narrow"><ErrorBox error={info.error} onRetry={() => info.refetch()} /></div>;
  if (seatsQ.isError) return <div className="container narrow"><ErrorBox error={seatsQ.error} onRetry={() => seatsQ.refetch()} /></div>;
  const s = info.data;
  const started = new Date(s.startsAt).getTime() <= Date.now();
  const canBook = user?.role === "CUSTOMER" || !user;
  const otherError = book.error instanceof ApiError && book.error.code !== "SEAT_UNAVAILABLE" ? book.error : null;

  return (
    <div className="container">
      <Link to={`/movies/${s.movie.id}`} className="back">← {s.movie.title}</Link>
      <header className="screening-head">
        <h1>{s.movie.title}</h1>
        <p className="muted">{formatDateTime(s.startsAt, s.cinema.timezone)} · {s.cinema.name} · {s.hall.name} · {formatDuration(s.movie.durationMin)} <Badge>{s.movie.ageRating}</Badge></p>
        <p className="muted">Стандарт <b>{formatMoney(s.standardPriceCents)}</b> · Премиум <b>{formatMoney(s.premiumPriceCents)}</b></p>
      </header>

      {started && <div className="alert alert--error" role="alert">Этот сеанс уже начался, бронирование закрыто.</div>}

      <div className="booking-layout">
        <div className="card seatcard">
          <SeatMap seats={seatsQ.data} selected={selected} onToggle={toggle} />
        </div>

        <aside className="card summary" aria-live="polite">
          <h2>Ваш выбор</h2>
          {chosen.length === 0 ? <p className="muted">Нажмите на свободные места в схеме зала.</p> : (
            <ul className="summary__list">
              {chosen.map((c) => (
                <li key={c.id}>
                  <span>Ряд {c.rowLabel}, место {c.number} {c.zone === "PREMIUM" && <Badge tone="accent">премиум</Badge>}</span>
                  <b>{formatMoney(c.zone === "PREMIUM" ? s.premiumPriceCents : s.standardPriceCents)}</b>
                </li>
              ))}
            </ul>
          )}
          <div className="summary__total"><span>{pluralTickets(chosen.length)}</span><b>{formatMoney(total)}</b></div>

          {notice && <div className="alert alert--warn" role="alert">{notice}</div>}
          {otherError && <div className="alert alert--error" role="alert">{otherError.message}</div>}
          {user && !canBook && <div className="alert alert--warn">Бронировать могут только покупатели. Вы вошли как {user.role === "MANAGER" ? "менеджер" : "администратор"}.</div>}

          <button
            className="btn btn--primary btn--block"
            disabled={started || chosen.length === 0 || book.isPending || (!!user && !canBook)}
            onClick={() => (user ? book.mutate() : nav(`/login?next=${encodeURIComponent(`/screenings/${id}`)}`))}
          >
            {book.isPending ? "Бронируем…" : user ? "Забронировать" : "Войти и забронировать"}
          </button>
          <p className="muted small">Итог — подсказка. Окончательную цену считает сервер. Бесплатная отмена до {30} минут до начала.</p>
        </aside>
      </div>
    </div>
  );
}
