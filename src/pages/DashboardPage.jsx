import { useEffect, useState } from "react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { mensajeDeApi } from "../utils/errores";

const ETIQUETAS_ESTADO = {
  pendiente: "Pendiente",
  en_progreso: "En progreso",
  resuelto: "Resuelto",
};

export default function DashboardPage() {
  const { isAdmin } = useAuth();
  const [metricas, setMetricas] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    fetchMetricas();
  }, [isAdmin]);

  async function fetchMetricas() {
    setLoading(true);
    setError("");

    try {
      const { data } = await api.get("/metricas");
      setMetricas(data);
    } catch (err) {
      setError(mensajeDeApi(err, "No se pudieron cargar las métricas."));
    } finally {
      setLoading(false);
    }
  }

  if (!isAdmin) {
    return (
      <div>
        <h1>Dashboard</h1>
        <p>Solo los administradores pueden ver las métricas.</p>
      </div>
    );
  }

  return (
    <div>
      <h1>Dashboard</h1>

      {loading && <p>Cargando...</p>}
      {error && <p className="error">{error}</p>}

      {metricas && (
        <>
          <h2>Total de reportes: {metricas.total}</h2>

          <h2>Por estado</h2>
          <ul className="list">
            {Object.entries(metricas.por_estado).map(([estado, total]) => (
              <li key={estado}>
                <strong>{ETIQUETAS_ESTADO[estado] || estado}</strong>
                <span> — {total}</span>
              </li>
            ))}
          </ul>

          <h2>Por categoría</h2>
          <ul className="list">
            {metricas.por_categoria.map((item) => (
              <li key={item.categoria}>
                <strong>{item.categoria}</strong>
                <span> — {item.total}</span>
              </li>
            ))}
            {metricas.por_categoria.length === 0 && <p>No hay categorías todavía.</p>}
          </ul>
        </>
      )}
    </div>
  );
}