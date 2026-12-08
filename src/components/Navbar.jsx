import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <header className="navbar">
      <div className="navbar-brand">CondoTrack</div>

      {user && (
        <nav className="navbar-links">
          <Link to="/reportes">Reportes</Link>
          <Link to="/categorias">Categorías</Link>
          {isAdmin && <Link to="/dashboard">Dashboard</Link>}
        </nav>
      )}

      <div className="navbar-user">
        {user ? (
          <>
            <span>
              {user.nombre}
              {user.rol && ` (${user.rol})`}
            </span>
            <button type="button" onClick={handleLogout}>
              Cerrar sesión
            </button>
          </>
        ) : (
          <>
            <Link to="/login">Iniciar sesión</Link>
            <Link to="/register">Registrarse</Link>
          </>
        )}
      </div>
    </header>
  );
}
