import { useEffect, useRef, type ReactNode } from "react";
import { ApiError } from "../api/client";
import { initials, posterStyle } from "../lib/poster";

export function Spinner({ label = "Загружаем…" }: { label?: string }) {
  return (
    <div className="spinner" role="status" aria-live="polite">
      <span className="spinner__dot" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = error instanceof ApiError ? error.message : "Не удалось загрузить данные";
  return (
    <div className="alert alert--error" role="alert">
      <span>{msg}</span>
      {onRetry && <button className="btn btn--ghost btn--sm" onClick={onRetry}>Повторить</button>}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty__icon" aria-hidden>🎞️</div>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Poster({ title, size = "md" }: { title: string; size?: "sm" | "md" | "lg" }) {
  return (
    <div className={`poster poster--${size}`} style={posterStyle(title)} aria-hidden>
      <span className="poster__letters">{initials(title)}</span>
    </div>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "ok" | "warn" | "danger" | "accent" }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

// Диалог подтверждения на нативном <dialog>: фокус и Esc работают из коробки.
export function ConfirmDialog(props: { open: boolean; title: string; text: string; confirmLabel: string; cancelLabel?: string; busy?: boolean; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (props.open && !d.open) d.showModal();
    if (!props.open && d.open) d.close();
  }, [props.open]);
  return (
    <dialog ref={ref} className="dialog" onClose={props.onClose} onClick={(e) => { if (e.target === ref.current) props.onClose(); }}>
      <h2>{props.title}</h2>
      <p>{props.text}</p>
      <div className="dialog__actions">
        <button className="btn btn--ghost" onClick={props.onClose} disabled={props.busy}>{props.cancelLabel ?? "Назад"}</button>
        <button className={`btn ${props.danger ? "btn--danger" : "btn--primary"}`} onClick={props.onConfirm} disabled={props.busy}>
          {props.busy ? "Подождите…" : props.confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
