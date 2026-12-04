import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SeatMap } from "../src/components/SeatMap";
import type { Seat } from "../src/api/types";

const seats: Seat[] = [
  { id: "1", rowLabel: "A", number: 1, zone: "STANDARD", occupied: false },
  { id: "2", rowLabel: "A", number: 2, zone: "STANDARD", occupied: true },
  { id: "3", rowLabel: "B", number: 1, zone: "PREMIUM", occupied: false },
];

describe("SeatMap", () => {
  it("состояние места доступно скринридеру и не только цветом", () => {
    render(<SeatMap seats={seats} selected={new Set(["3"])} onToggle={() => {}} />);
    expect(screen.getByLabelText("Ряд A, место 1, стандарт, свободно")).toBeEnabled();
    expect(screen.getByLabelText("Ряд A, место 2, стандарт, занято")).toBeDisabled();
    const sel = screen.getByLabelText("Ряд B, место 1, премиум, выбрано");
    expect(sel).toHaveAttribute("aria-pressed", "true");
    expect(sel).toHaveTextContent("✓");
  });
  it("клик по свободному месту вызывает onToggle, по занятому нет", () => {
    const onToggle = vi.fn();
    render(<SeatMap seats={seats} selected={new Set()} onToggle={onToggle} />);
    fireEvent.click(screen.getByLabelText(/место 1, стандарт, свободно/));
    fireEvent.click(screen.getByLabelText(/место 2, стандарт, занято/));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle.mock.calls[0][0].id).toBe("1");
  });
});
