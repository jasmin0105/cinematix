import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const isMock = import.meta.env.MODE === "mock";

  return (
    <>
      <a className="skip-link" href="#main">К содержимому</a>
      {isMock && (
        <div className="mockbar" role="note">
          Демо-режим: данные хранятся в браузере, сервер не нужен. <Link to="/login">Демо-аккаунты</Link>
        </div>
      )}
      <header className="header">
        <div className="container header__inner">
          <Link to="/" className="logo" aria-label="CinemaTix — на главную">
            <span className="logo__mark" aria-hidden>
              <svg viewBox="0 0 32 32" width="26" height="26"><path d="M5 9h22v5a3 3 0 0 0 0 6v5H5v-5a3 3 0 0 0 0-6z" fill="currentColor" /></svg>
            </span>
            <span>Cinema<b>Tix</b></span>
          </Link>
          <nav className="nav" aria-label="Основное меню">
            <NavLink to="/" end>Фильмы</NavLink>
            {user?.role === "CUSTOMER" && <NavLink to="/me/bookings">Мои брони</NavLink>}
            {user?.role === "MANAGER" && <NavLink to="/manager">Расписание</NavLink>}
            {user?.role === "ADMIN" && <NavLink to="/admin">Кинотеатры</NavLink>}
          </nav>
          <div className="header__user">
            {user ? (
              <>
                <span className="header__email" title={user.email}>{user.email}</span>
                <button className="btn btn--ghost btn--sm" onClick={async () => { await logout(); nav("/"); }}>Выйти</button>
              </>
            ) : (
              <>
                <Link className="btn btn--ghost btn--sm" to="/login">Войти</Link>
                <Link className="btn btn--primary btn--sm" to="/register">Регистрация</Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer className="footer">
        <div className="container">CinemaTix · учебный проект · билеты в кино без двойных продаж</div>
      </footer>
    </>
  );
}
