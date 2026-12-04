import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/endpoints";
import { ApiError } from "../api/client";
import type { Booking } from "../api/types";
import { Badge, ConfirmDialog, EmptyState, ErrorBox, Spinner } from "../components/ui";
import { formatDateTime, formatMoney, formatTime, pluralTickets } from "../lib/format";

const TABS = [
  { id: "upcoming", label: "Предстоящие", empty: "Предстоящих броней нет" },
  { id: "past", label: "Прошедшие", empty: "Прошедших сеансов пока нет" },
  { id: "cancelled", label: "Отменённые", empty: "Отменённых броней нет" },
] as const;
type Tab = (typeof TABS)[number]["id"];

function Row({ b, onCancel }: { b: Booking; onCancel: (b: Booking) => void }) {
  const s = b.screening;
  return (
    <li className="card brow">
      <div className="brow__date" aria-hidden>
        <b>{new Intl.DateTimeFormat("ru-RU", { timeZone: s.cinemaTimezone, day: "numeric" }).format(new Date(s.startsAt))}</b>
        <span>{new Intl.DateTimeFormat("ru-RU", { timeZone: s.cinemaTimezone, month: "short" }).format(new Date(s.startsAt))}</span>
      </div>
      <div className="brow__main">
        <h3><Link to={`/bookings/${b.id}`}>{s.movieTitle}</Link></h3>
        <p className="muted">{formatDateTime(s.startsAt, s.cinemaTimezone)} · {s.cinemaName} · {s.hallName}</p>
        <p>{b.tickets.map((t) => `${t.rowLabel}${t.number}`).join(", ")} <span className="muted">({pluralTickets(b.tickets.length)})</span></p>
      </div>
      <div className="brow__side">
        <b>{formatMoney(b.totalCents)}</b>
        {b.status === "CANCELLED" ? <Badge tone="danger">Отменена</Badge> : b.canCancel
          ? <button className="btn btn--ghost btn--sm" onClick={() => onCancel(b)}>Отменить</button>
          : <small className="muted">отмена до {formatTime(b.cancelDeadline, s.cinemaTimezone)} закрыта</small>}
      </div>
    </li>
  );
}

export function MyBookingsPage() {
  const [tab, setTab] = useState<Tab>("upcoming");
  const [target, setTarget] = useState<Booking | null>(null);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["my-bookings", tab], queryFn: () => api.myBookings(tab) });
  const cancel = useMutation({
    mutationFn: (id: string) => api.cancelBooking(id),
    onSettled: () => { setTarget(null); qc.invalidateQueries({ queryKey: ["my-bookings"] }); },
  });

  return (
    <div className="container narrow">
      <h1>Мои брони</h1>
      <div className="tabs" role="tablist">
        {TABS.map((t) => <button key={t.id} role="tab" aria-selected={tab === t.id} className={`tab ${tab === t.id ? "tab--on" : ""}`} onClick={() => { cancel.reset(); setTab(t.id); }}>{t.label}</button>)}
      </div>
      {cancel.isError && <ErrorBox error={cancel.error} />}
      {cancel.error instanceof ApiError && cancel.error.code === "CANCEL_DEADLINE_PASSED" && <p className="muted small">Обновили список: кнопка отмены для этой брони скрыта.</p>}
      {q.isPending ? <Spinner /> : q.isError ? <ErrorBox error={q.error} onRetry={() => q.refetch()} /> :
        q.data.length === 0 ? <EmptyState title={TABS.find((t) => t.id === tab)!.empty} action={tab === "upcoming" ? <Link className="btn btn--primary" to="/">Выбрать фильм</Link> : undefined} /> :
        <ul className="list">{q.data.map((b) => <Row key={b.id} b={b} onCancel={setTarget} />)}</ul>}
      <ConfirmDialog open={!!target} danger title="Отменить бронь?" text={target ? `«${target.screening.movieTitle}», ${pluralTickets(target.tickets.length)}. Места сразу освободятся.` : ""} confirmLabel="Да, отменить" cancelLabel="Оставить" busy={cancel.isPending} onConfirm={() => target && cancel.mutate(target.id)} onClose={() => setTarget(null)} />
    </div>
  );
}
