import { Fragment, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/endpoints";
import { ApiError } from "../api/client";
import type { ManagerScreening } from "../api/types";
import { Badge, ConfirmDialog, EmptyState, ErrorBox, Spinner } from "../components/ui";
import { formatDateTime, formatMoney } from "../lib/format";

// «2026-12-05T18:30» (локальное время кинотеатра) -> ISO в UTC.
// Часовой пояс кинотеатра вычисляем через Intl, чтобы не зависеть от пояса компьютера менеджера.
function localToIso(local: string, tz: string) {
  const [d, t] = local.split("T"); const [y, mo, da] = d.split("-").map(Number); const [h, mi] = t.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, da, h, mi);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(guess));
  const get = (k: string) => Number(parts.find((p) => p.type === k)!.value);
  const asLocal = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return new Date(guess - (asLocal - guess)).toISOString();
}

function Sales({ id }: { id: string }) {
  const q = useQuery({ queryKey: ["sales", id], queryFn: () => api.screeningSales(id) });
  if (q.isPending) return <Spinner />;
  if (q.isError) return <ErrorBox error={q.error} />;
  return q.data.tickets.length === 0 ? <p className="muted">Билетов пока нет.</p> : (
    <>
      <table className="table table--compact"><thead><tr><th>Место</th><th>Покупатель</th><th>Цена</th><th>Статус</th></tr></thead>
        <tbody>{q.data.tickets.map((t) => <tr key={t.ticketId}><td>{t.seat}</td><td>{t.customerEmail}</td><td>{formatMoney(t.priceCents)}</td><td>{t.status === "ACTIVE" ? <Badge tone="ok">активен</Badge> : <Badge tone="danger">отменён</Badge>}</td></tr>)}</tbody></table>
      <p><b>Выручка: {formatMoney(q.data.totalCents)}</b></p>
    </>
  );
}

export function ManagerPage() {
  const qc = useQueryClient();
  const opts = useQuery({ queryKey: ["mgr-options"], queryFn: api.managerOptions });
  const list = useQuery({ queryKey: ["mgr-screenings"], queryFn: api.managerScreenings });
  const [form, setForm] = useState({ movieId: "", hallId: "", startsAt: "", standard: "8", premium: "14" });
  const [open, setOpen] = useState<string | null>(null);
  const [del, setDel] = useState<ManagerScreening | null>(null);
  const [showAll, setShowAll] = useState(false);

  const create = useMutation({
    mutationFn: () => api.createScreening({
      movieId: form.movieId, hallId: form.hallId,
      startsAt: localToIso(form.startsAt, opts.data!.cinema.timezone),
      standardPriceCents: Math.round(Number(form.standard.replace(",", ".")) * 100),
      premiumPriceCents: Math.round(Number(form.premium.replace(",", ".")) * 100),
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["mgr-screenings"] }); setForm((f) => ({ ...f, startsAt: "" })); },
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.deleteScreening(id),
    onSettled: () => { setDel(null); qc.invalidateQueries({ queryKey: ["mgr-screenings"] }); },
  });

  const submit = (e: FormEvent) => { e.preventDefault(); create.mutate(); };
  if (opts.isPending || list.isPending) return <div className="container"><Spinner /></div>;
  if (opts.isError) return <div className="container"><ErrorBox error={opts.error} onRetry={() => opts.refetch()} /></div>;
  const tz = opts.data.cinema.timezone;
  const err = create.error instanceof ApiError ? create.error : null;
  const nextFree = err?.code === "HALL_OVERLAP" ? (err.details as { nextFreeAt?: string })?.nextFreeAt : null;

  return (
    <div className="container">
      <h1>Расписание</h1>
      <p className="muted">{opts.data.cinema.name}, {opts.data.cinema.city} · время по часовому поясу кинотеатра ({tz})</p>

      <form className="card form-grid" onSubmit={submit}>
        <h2>Новый сеанс</h2>
        <label className="field-block">Фильм
          <select required value={form.movieId} onChange={(e) => setForm({ ...form, movieId: e.target.value })}>
            <option value="">Выберите…</option>{opts.data.movies.map((m) => <option key={m.id} value={m.id}>{m.title} ({m.durationMin} мин)</option>)}
          </select></label>
        <label className="field-block">Зал
          <select required value={form.hallId} onChange={(e) => setForm({ ...form, hallId: e.target.value })}>
            <option value="">Выберите…</option>{opts.data.halls.map((h) => <option key={h.id} value={h.id}>{h.name} ({h.capacity} мест)</option>)}
          </select></label>
        <label className="field-block">Начало
          <input type="datetime-local" required value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></label>
        <label className="field-block">Цена стандарт, €
          <input inputMode="decimal" required value={form.standard} onChange={(e) => setForm({ ...form, standard: e.target.value })} /></label>
        <label className="field-block">Цена премиум, €
          <input inputMode="decimal" required value={form.premium} onChange={(e) => setForm({ ...form, premium: e.target.value })} /></label>
        <div className="form-grid__actions">
          <button className="btn btn--primary" disabled={create.isPending}>{create.isPending ? "Создаём…" : "Создать сеанс"}</button>
        </div>
        {err && <div className="alert alert--error form-grid__full" role="alert">{err.message}{nextFree && <> Ближайшее свободное время: <b>{formatDateTime(nextFree, tz)}</b>.</>}</div>}
        {create.isSuccess && <div className="alert alert--ok form-grid__full" role="status">Сеанс создан.</div>}
        <p className="muted small form-grid__full">После фильма зал закрывается на 15 минут для уборки. Пересекающиеся сеансы в одном зале система не пропустит.</p>
      </form>

      <h2 className="section-title">Предстоящие сеансы</h2>
      {remove.isError && <ErrorBox error={remove.error} />}
      {list.isError ? <ErrorBox error={list.error} /> : list.data.length === 0 ? <EmptyState title="Сеансов пока нет" text="Создайте первый сеанс в форме выше." /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Время</th><th>Фильм</th><th>Зал</th><th>Цены</th><th>Продано</th><th /></tr></thead>
            <tbody>
              {(showAll ? list.data : list.data.slice(0, 12)).map((s) => (
                <Fragment key={s.id}>
                  <tr>
                    <td>{formatDateTime(s.startsAt, tz)}</td><td>{s.movie.title}</td><td>{s.hall.name}</td>
                    <td>{formatMoney(s.standardPriceCents)} / {formatMoney(s.premiumPriceCents)}</td>
                    <td><div className="meter" aria-label={`Продано ${s.soldCount} из ${s.capacity}`}><i style={{ width: `${(s.soldCount / s.capacity) * 100}%` }} /></div><small>{s.soldCount} из {s.capacity}</small></td>
                    <td className="right">
                      <button className="btn btn--ghost btn--sm" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>Продажи</button>{" "}
                      <button className="btn btn--ghost btn--sm" onClick={() => setDel(s)}>Удалить</button>
                    </td>
                  </tr>
                  {open === s.id && <tr><td colSpan={6}><Sales id={s.id} /></td></tr>}
                </Fragment>
              ))}
            </tbody>
          </table>
          {list.data.length > 12 && <div className="center" style={{ padding: 12 }}><button className="btn btn--ghost btn--sm" onClick={() => setShowAll(!showAll)}>{showAll ? "Свернуть" : `Показать все (${list.data.length})`}</button></div>}
        </div>
      )}
      <ConfirmDialog open={!!del} danger title="Удалить сеанс?" text={del ? `«${del.movie.title}», ${formatDateTime(del.startsAt, tz)}. Если на сеанс есть брони, удалить его нельзя.` : ""} confirmLabel="Удалить" busy={remove.isPending} onConfirm={() => del && remove.mutate(del.id)} onClose={() => setDel(null)} />
    </div>
  );
}
