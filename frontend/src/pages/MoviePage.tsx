import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/endpoints";
import { ApiError } from "../api/client";
import { Badge, EmptyState, ErrorBox, Poster, Spinner } from "../components/ui";
import { formatDay, formatDuration, formatMoney, formatTime } from "../lib/format";

export function MoviePage() {
  const { id = "" } = useParams();
  const q = useQuery({ queryKey: ["movie", id], queryFn: () => api.movie(id) });

  if (q.isPending) return <div className="container"><Spinner /></div>;
  if (q.isError) {
    return <div className="container narrow">{q.error instanceof ApiError && q.error.status === 404
      ? <EmptyState title="Фильм не найден" action={<Link className="btn btn--primary" to="/">К каталогу</Link>} />
      : <ErrorBox error={q.error} onRetry={() => q.refetch()} />}</div>;
  }
  const { movie, schedule } = q.data;

  return (
    <div className="container">
      <Link to="/" className="back">← Все фильмы</Link>
      <section className="movie-head">
        <Poster title={movie.title} size="lg" />
        <div>
          <div className="movie__top"><Badge>{movie.ageRating}</Badge>{movie.genres.map((g) => <Badge key={g.id} tone="accent">{g.name}</Badge>)}</div>
          <h1>{movie.title}</h1>
          <p className="muted">{formatDuration(movie.durationMin)}</p>
          <p className="lead">{movie.description}</p>
          {movie.minPriceCents != null && <p>Билеты от <b>{formatMoney(movie.minPriceCents)}</b></p>}
        </div>
      </section>

      <h2 className="section-title">Расписание</h2>
      {schedule.length === 0 ? (
        <EmptyState title="Сеансов пока нет" text={movie.status === "coming_soon" ? "Фильм скоро выйдет в прокат." : "Загляните позже: расписание обновляется."} />
      ) : schedule.map(({ cinema, days }) => (
        <section key={cinema.id} className="card schedule">
          <header>
            <h3>{cinema.name}</h3>
            <p className="muted">{cinema.city}{cinema.address ? `, ${cinema.address}` : ""}</p>
          </header>
          {days.map((d) => (
            <div className="schedule__day" key={d.date}>
              <div className="schedule__date">{formatDay(d.date)}</div>
              <ul className="times">
                {d.screenings.map((s) => (
                  <li key={s.id}>
                    <Link className="time" to={`/screenings/${s.id}`} aria-label={`${formatTime(s.startsAt, cinema.timezone)}, ${s.hallName}, от ${formatMoney(s.minPriceCents)}`}>
                      <b>{formatTime(s.startsAt, cinema.timezone)}</b>
                      <span>{formatMoney(s.minPriceCents)}</span>
                      <small>{s.hallName}</small>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
