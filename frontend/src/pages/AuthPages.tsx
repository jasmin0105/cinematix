import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import type { Role } from "../api/types";

const home = (role: Role) => (role === "MANAGER" ? "/manager" : role === "ADMIN" ? "/admin" : "/");
// Защита от «открытого редиректа»: после входа переходим только на внутренние адреса.
const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : null);

const DEMO = [
  { role: "Покупатель", email: "demo@cinematix.kg" },
  { role: "Менеджер", email: "manager@cinematix.kg" },
  { role: "Админ", email: "admin@cinematix.kg" },
];

function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { user, login, register } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const isLogin = mode === "login";

  if (user) return <Navigate to={next ?? home(user.role)} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const u = await (isLogin ? login : register)(email.trim(), password);
      nav(next ?? home(u.role), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, "UNKNOWN", "Что-то пошло не так"));
    } finally { setBusy(false); }
  };

  const fieldErr = (k: string) => ((error?.details as Record<string, string[]> | null)?.[k] ?? [])[0];

  return (
    <div className="container auth">
      <form className="card auth__card" onSubmit={submit} noValidate>
        <h1>{isLogin ? "Вход" : "Регистрация"}</h1>
        <p className="muted">{isLogin ? "Войдите, чтобы бронировать билеты." : "Создайте аккаунт покупателя за полминуты."}</p>
        <label className="field-block">Email
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!fieldErr("email")} />
          {fieldErr("email") && <span className="field-error">{fieldErr("email")}</span>}
        </label>
        <label className="field-block">Пароль
          <input type="password" autoComplete={isLogin ? "current-password" : "new-password"} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!fieldErr("password")} />
          {fieldErr("password") && <span className="field-error">{fieldErr("password")}</span>}
          {!isLogin && !fieldErr("password") && <span className="hint">Не короче 8 символов</span>}
        </label>
        {error && !error.details && <div className="alert alert--error" role="alert">{error.message}</div>}
        {error && error.details != null && <div className="alert alert--error" role="alert">{error.message}</div>}
        <button className="btn btn--primary btn--block" disabled={busy}>{busy ? "Подождите…" : isLogin ? "Войти" : "Создать аккаунт"}</button>
        <p className="muted small center">
          {isLogin ? <>Нет аккаунта? <Link to={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Зарегистрироваться</Link></> : <>Уже есть аккаунт? <Link to={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Войти</Link></>}
        </p>
        {isLogin && import.meta.env.MODE === "mock" && (
          <div className="demo">
            <p className="small"><b>Демо-аккаунты</b> (пароль <code>password123</code>). Нажмите, чтобы подставить:</p>
            <div className="chips">{DEMO.map((d) => <button type="button" key={d.email} className="chip" onClick={() => { setEmail(d.email); setPassword("password123"); }}>{d.role}</button>)}</div>
          </div>
        )}
      </form>
    </div>
  );
}
export const LoginPage = () => <AuthForm mode="login" />;
export const RegisterPage = () => <AuthForm mode="register" />;
