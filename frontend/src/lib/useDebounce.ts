import { useEffect, useState } from "react";

// Откладывает обновление значения: поиск не дёргает сервер на каждую букву.
export function useDebounce<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
