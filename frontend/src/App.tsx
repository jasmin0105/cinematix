import { Route, Routes, Link } from "react-router-dom";
import { Layout } from "./components/Layout";
import { RequireRole } from "./auth/RequireRole";
import { HomePage } from "./pages/HomePage";
import { MoviePage } from "./pages/MoviePage";
import { ScreeningPage } from "./pages/ScreeningPage";
import { BookingPage } from "./pages/BookingPage";
import { MyBookingsPage } from "./pages/MyBookingsPage";
import { LoginPage, RegisterPage } from "./pages/AuthPages";
import { ManagerPage } from "./pages/ManagerPage";
import { AdminPage } from "./pages/AdminPage";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="movies/:id" element={<MoviePage />} />
        <Route path="screenings/:id" element={<ScreeningPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="bookings/:id" element={<RequireRole roles={["CUSTOMER"]}><BookingPage /></RequireRole>} />
        <Route path="me/bookings" element={<RequireRole roles={["CUSTOMER"]}><MyBookingsPage /></RequireRole>} />
        <Route path="manager" element={<RequireRole roles={["MANAGER"]}><ManagerPage /></RequireRole>} />
        <Route path="admin" element={<RequireRole roles={["ADMIN"]}><AdminPage /></RequireRole>} />
        <Route path="*" element={<div className="container narrow"><div className="empty"><h1>404</h1><p>Такой страницы нет.</p><Link className="btn btn--primary" to="/">На главную</Link></div></div>} />
      </Route>
    </Routes>
  );
}
