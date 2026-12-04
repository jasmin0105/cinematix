import type { Seat } from "../api/types";

interface Props {
  seats: Seat[];
  selected: Set<string>;
  onToggle: (seat: Seat) => void;
}

// Схема зала. Состояние места передаётся не только цветом: свободное — контур,
// занятое — штриховка и значок ✕, выбранное — заливка и значок ✓. Для скринридера есть aria-label.
export function SeatMap({ seats, selected, onToggle }: Props) {
  const rows = new Map<string, Seat[]>();
  for (const s of [...seats].sort((a, b) => a.rowLabel.localeCompare(b.rowLabel) || a.number - b.number)) {
    rows.set(s.rowLabel, [...(rows.get(s.rowLabel) ?? []), s]);
  }
  return (
    <div className="seatmap">
      <div className="screen" aria-hidden><span>ЭКРАН</span></div>
      <div className="seatmap__scroll" role="group" aria-label="Схема зала">
        {[...rows].map(([label, list]) => (
          <div className="seatrow" key={label}>
            <span className="seatrow__label" aria-hidden>{label}</span>
            <div className="seatrow__seats">
              {list.map((s) => {
                const isSel = selected.has(s.id);
                const state = s.occupied ? "occupied" : isSel ? "selected" : "free";
                const zone = s.zone === "PREMIUM" ? "премиум" : "стандарт";
                const stateText = s.occupied ? "занято" : isSel ? "выбрано" : "свободно";
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`seat seat--${state} ${s.zone === "PREMIUM" ? "seat--premium" : ""}`}
                    disabled={s.occupied}
                    aria-pressed={s.occupied ? undefined : isSel}
                    aria-label={`Ряд ${s.rowLabel}, место ${s.number}, ${zone}, ${stateText}`}
                    onClick={() => onToggle(s)}
                  >
                    {s.occupied ? "✕" : isSel ? "✓" : s.number}
                  </button>
                );
              })}
            </div>
            <span className="seatrow__label" aria-hidden>{label}</span>
          </div>
        ))}
      </div>
      <ul className="legend" aria-label="Обозначения">
        <li><span className="seat seat--free seat--demo" /> Свободно</li>
        <li><span className="seat seat--selected seat--demo" /> Выбрано</li>
        <li><span className="seat seat--occupied seat--demo" /> Занято</li>
        <li><span className="seat seat--free seat--premium seat--demo" /> Премиум</li>
      </ul>
    </div>
  );
}
