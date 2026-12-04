import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/endpoints";
import { ApiError } from "../api/client";
import { Badge, ConfirmDialog, ErrorBox, Spinner } from "../components/ui";
import { formatDateTime, formatMoney } from "../lib/format";

export function BookingPage() {
  const { id = "" } = useParams();
  const justBooked = (useLocation().state as { justBooked?: boolean } | null)?.justBooked;
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const q = useQuery({ queryKey: ["booking", id], queryFn: () => api.booking(id) });
  const cancel = useMutation({
    mutationFn: () => api.cancelBooking(id),
    onSuccess: (b) => { qc.setQueryData(["booking", id], b); qc.invalidateQueries({ queryKey: ["my-bookings"] }); setConfirm(false); },
    onError: () => setConfirm(false),
  });

  if (q.isPending) return <div className="container"><Spinner /></div>;
  if (q.isError) return <div className="container narrow"><ErrorBox error={q.error} onRetry={() => q.refetch()} /><Link to="/me/bookings" className="back">← Мои брони</Link></div>;
  const b = q.data; const s = b.screening;

  return (
    <div className="container narrow">
      {justBooked && b.status === "CONFIRMED" && (
        <div className="alert alert--ok" role="status"><b>Готово!</b> Бронь оформлена. Билеты ниже, они также сохранены в разделе «Мои брони».</div>
      )}
      <article className={`ticket ${b.status === "CANCELLED" ? "ticket--cancelled" : ""}`}>
        <div className="ticket__main">
          <div className="ticket__head">
            <Badge tone={b.status === "CONFIRMED" ? "ok" : "danger"}>{b.status === "CONFIRMED" ? "Подтверждена" : "Отменена"}</Badge>
            <span className="muted small">Бронь № {b.id}</span>
          </div>
          <h1>{s.movieTitle}</h1>
          <p>{formatDateTime(s.startsAt, s.cinemaTimezone)}</p>
          <p className="muted">{s.cinemaName} · {s.hallName}</p>
          <ul className="ticket__seats">
            {b.tickets.map((t) => (
              <li key={t.id}><span>Ряд {t.rowLabel}, место {t.number} {t.zone === "PREMIUM" && <Badge tone="accent">премиум</Badge>}</span><b>{formatMoney(t.priceCents)}</b></li>
            ))}
          </ul>
          <div className="summary__total"><span>Итого</span><b>{formatMoney(b.totalCents)}</b></div>
        </div>
        <div className="ticket__stub" aria-hidden>
          <span>{b.tickets.map((t) => `${t.rowLabel}${t.number}`).join(" · ")}</span>
        </div>
      </article>

      {cancel.isError && <ErrorBox error={cancel.error} />}
      <div className="actions">
        <Link to="/me/bookings" className="btn btn--ghost">Мои брони</Link>
        {b.status === "CONFIRMED" && (b.canCancel
          ? <button className="btn btn--danger" onClick={() => setConfirm(true)}>Отменить бронь</button>
          : <span className="muted small">Отмена закрыта: до начала меньше 30 минут</span>)}
      </div>
      <ConfirmDialog open={confirm} danger title="Отменить бронь?" text="Места сразу освободятся и станут доступны другим зрителям. Действие нельзя отменить." confirmLabel="Да, отменить" cancelLabel="Оставить" busy={cancel.isPending} onConfirm={() => cancel.mutate()} onClose={() => setConfirm(false)} />
      {cancel.error instanceof ApiError && cancel.error.code === "CANCEL_DEADLINE_PASSED" && <p className="muted small">Дедлайн: {formatDateTime(b.cancelDeadline, s.cinemaTimezone)}</p>}
    </div>
  );
}
