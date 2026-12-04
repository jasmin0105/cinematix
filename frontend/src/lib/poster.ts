// Постеров у нас нет, поэтому рисуем «обложку» из названия: стабильный цвет и инициалы.
// Одинаковое название всегда даёт одинаковую обложку.
export function posterStyle(title: string) {
  let h = 0;
  for (const ch of title) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return {
    background: `linear-gradient(145deg, hsl(${h} 55% 28%) 0%, hsl(${(h + 50) % 360} 60% 14%) 70%, #0e0b14 100%)`,
  };
}
export const initials = (title: string) =>
  title.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
