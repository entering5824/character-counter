import { Navigate, Outlet, Routes, Route, useLocation } from "react-router-dom";
import Home from "./pages/Home.jsx";
import Setting from "./pages/Setting.jsx";
import Obs from "./pages/Obs.jsx";
import CharacterDetail from "./pages/CharacterDetail.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import { useAuth } from "./lib/useAuth.js";

function RequireAuth() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

function RequireRole({ roles }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<RequireAuth />}>
        <Route path="/" element={<Home />} />
        <Route path="/obs" element={<Obs />} />

        <Route element={<RequireRole roles={["admin"]} />}>
          <Route path="/setting" element={<Setting />} />
        </Route>

        <Route element={<RequireRole roles={["admin"]} />}>
          <Route path="/character/:name" element={<CharacterDetail />} />
        </Route>
      </Route>
    </Routes>
  );
}
