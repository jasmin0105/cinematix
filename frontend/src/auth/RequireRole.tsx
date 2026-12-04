import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import type { Role } from "../api/types";
import { Spinner } from "../components/ui";
import { useAuth } from "./AuthContext";

// Защита страниц на стороне интерфейса. Это только удобство для пользователя:
// настоящая проверка прав всегда выполняется на сервере.
export function RequireRole({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner label="Проверяем вход…" />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="container narrow">
        <div className="empty">
          <h1>Нет доступа</h1>
          <p>Эта страница доступна только для роли: {roles.join(", ")}. Вы вошли как {user.email}.</p>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
