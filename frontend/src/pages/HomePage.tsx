import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/endpoints";
import type { Movie } from "../api/types";
import { Badge, EmptyState, ErrorBox, Poster, Spinner } from "../components/ui";
import { formatDuration, formatMoney } from "../lib/format";
import { useDebounce } from "../lib/useDebounce";

const ymd = (offset: number) => {
  const d = new Date(); d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function MovieCard({ m }: { m: Movie }) {
  return (
    <Link to={`/movies/${m.id}`} className="card movie">
      <Poster title={m.title} />
      <div className="movie__body">
        <div className="movie__top"><Badge>{m.ageRating}</Badge>{m.status === "coming_soon" && <Badge tone="accent">Скоро</Badge>}</div>
        <h3>{m.title}</h3>
        <p className="muted">{m.genres.map((g) => g.name).join(", ")} · {formatDuration(m.durationMin)}</p>
        <p className="movie__price">{m.minPriceCents != null ? <>от <b>{formatMoney(m.minPriceCents)}</b></> : <span className="muted">С {new Date(m.releaseDate).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}</span>}</p>
      </div>
    </Link>
  );
}

export function HomePage() {
  const [params, setParams] = useSearchParams();
  const cinemaId = params.get("cinemaId") ?? "";
  const genreId = params.get("genreId") ?? "";
  const date = params.get("date") ?? "";
  const [text, setText] = useState(params.get("q") ?? "");
  const q = useDebounce(text.trim(), 300);

  // Фильтры живут в адресной строке: страницей с фильтрами можно поделиться, «Назад» работает.
  const setParam = (k: string, v: string) => setParams((p) => { const n = new URLSearchParams(p); v ? n.set(k, v) : n.delete(k); return n; }, { replace: true });
  useEffect(() => { setParam("q", q); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [q]);

  const cinemas = useQuery({ queryKey: ["cinemas"], queryFn: api.cinemas });
  const genres = useQuery({ queryKey: ["genres"], queryFn: api.genres });
  const hasFilters = Boolean(q || cinemaId || genreId || date);
  const now = useQuery({ queryKey: ["movies", "now", q, cinemaId, genreId, date], queryFn: () => api.movies({ q, cinemaId, genreId, date, status: "now_showing" }), placeholderData: (p) => p });
  const soon = useQuery({ queryKey: ["movies", "soon"], queryFn: () => api.movies({ status: "coming_soon" }), enabled: !hasFilters });

  const reset = () => { setText(""); setParams({}, { replace: true }); };

  return (
    <>
      <section className="hero">
        <div className="container">
          <p className="eyebrow">Кинотеатры · Бишкек · Алматы</p>
          <h1>Выберите фильм.<br /><em>Займите лучшее место.</em></h1>
          <p className="hero__lead">Бронируйте билеты за минуту. Каждое место продаётся только один раз.</p>
        </div>
      </section>

      <div className="container">
        <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
          <label className="field field--grow">
            <span className="sr-only">Название фильма</span>
            <input type="search" placeholder="Найти фильм по названию" value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <label className="field">
            <span className="sr-only">Кинотеатр</span>
            <select value={cinemaId} onChange={(e) => setParam("cinemaId", e.target.value)}>
              <option value="">Все кинотеатры</option>
              {cinemas.data?.map((c) => <option key={c.id} value={c.id}>{c.name}, {c.city}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="sr-only">Дата сеанса</span>
            <input type="date" value={date} min={ymd(0)} onChange={(e) => setParam("date", e.target.value)} />
          </label>
        </form>
        <div className="chips" aria-label="Быстрый выбор даты и жанра">
          <button className={`chip ${date === ymd(0) ? "chip--on" : ""}`} onClick={() => setParam("date", date === ymd(0) ? "" : ymd(0))}>Сегодня</button>
          <button className={`chip ${date === ymd(1) ? "chip--on" : ""}`} onClick={() => setParam("date", date === ymd(1) ? "" : ymd(1))}>Завтра</button>
          <span className="chips__sep" aria-hidden />
          {genres.data?.map((g) => (
            <button key={g.id} className={`chip ${genreId === g.id ? "chip--on" : ""}`} aria-pressed={genreId === g.id} onClick={() => setParam("genreId", genreId === g.id ? "" : g.id)}>{g.name}</button>
          ))}
          {hasFilters && <button className="chip chip--reset" onClick={reset}>Сбросить ✕</button>}
        </div>

        <h2 className="section-title">Сейчас в кино</h2>
        {now.isPending ? <Spinner /> : now.isError ? <ErrorBox error={now.error} onRetry={() => now.refetch()} /> :
          now.data.length === 0 ? (
            <EmptyState title="По вашему запросу сеансов не найдено" text="Попробуйте изменить дату, кинотеатр или название." action={<button className="btn btn--primary" onClick={reset}>Сбросить фильтры</button>} />
          ) : (
            <div className="grid" aria-busy={now.isFetching}>{now.data.map((m) => <MovieCard key={m.id} m={m} />)}</div>
          )}

        {!hasFilters && soon.data && soon.data.length > 0 && (
          <>
            <h2 className="section-title">Скоро</h2>
            <div className="grid">{soon.data.map((m) => <MovieCard key={m.id} m={m} />)}</div>
          </>
        )}
      </div>
    </>
  );
}
