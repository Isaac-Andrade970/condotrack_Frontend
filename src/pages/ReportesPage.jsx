import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../api/axios";
import FiltrosReportes from "../components/FiltrosReportes";
import { useAuth } from "../context/AuthContext";
import { mensajeDeApi } from "../utils/errores";

const emptyForm = { titulo: "", descripcion: "", torre_unidad: "", categoria_id: "" };
const ESTADOS = ["pendiente", "en_progreso", "resuelto"];

export default function ReportesPage() {
  const [reportes, setReportes] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [estadoError, setEstadoError] = useState("");
  const { user, isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const consulta = searchParams.toString();

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    // Si los filtros cambian antes de que llegue la respuesta, se descarta.
    let vigente = true;

    async function cargar() {
      setLoading(true);
      setError("");

      try {
        const [reportesRes, categoriasRes] = await Promise.all([
          api.get(`/reportes?${consulta}`),
          api.get("/categorias"),
        ]);
        if (!vigente) return;
        setReportes(reportesRes.data);
        setCategorias(categoriasRes.data);
      } catch (err) {
        if (vigente) setError(mensajeDeApi(err, "No se pudieron cargar los reportes."));
      } finally {
        if (vigente) setLoading(false);
      }
    }

    cargar();
    return () => {
      vigente = false;
    };
  }, [consulta]);

  function startEdit(reporte) {
    setEditingId(reporte.id);
    setForm({
      titulo: reporte.titulo,
      descripcion: reporte.descripcion || "",
      torre_unidad: reporte.torre_unidad || "",
      categoria_id: reporte.categoria_id,
      estado: reporte.estado,
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setFormError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");

    try {
      if (editingId) {
        const { data } = await api.patch(`/reportes/${editingId}`, form);
        setReportes((prev) => prev.map((r) => (r.id === editingId ? data : r)));
      } else {
        const { data } = await api.post("/reportes", form);
        setReportes((prev) => [...prev, data]);
      }

      cancelEdit();
    } catch (err) {
      setFormError(mensajeDeApi(err, "No se pudo guardar el reporte."));
    }
  }

  // Un administrador solo puede cambiar el estado de un reporte ajeno: el PATCH
  // lleva únicamente `estado` (si trajera titulo, descripcion, etc. la API da 403).
  async function handleCambiarEstado(id, estado) {
    setEstadoError("");

    try {
      const { data } = await api.patch(`/reportes/${id}`, { estado });
      setReportes((prev) => prev.map((r) => (r.id === id ? data : r)));
    } catch (err) {
      setEstadoError(mensajeDeApi(err, "No se pudo cambiar el estado del reporte."));
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("¿Eliminar este reporte?")) return;

    setDeleteError("");
    try {
      await api.delete(`/reportes/${id}`);
      setReportes((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setDeleteError(mensajeDeApi(err, "No se pudo eliminar el reporte."));
    }
  }

  function categoriaNombre(id) {
    return categorias.find((c) => c.id === id)?.nombre || "—";
  }

  return (
    <div>
      <h1>Reportes</h1>

      <form onSubmit={handleSubmit} className="stacked-form">
        <input
          type="text"
          placeholder="Título"
          value={form.titulo}
          onChange={(e) => setForm({ ...form, titulo: e.target.value })}
          required
        />
        <input
          type="text"
          placeholder="Descripción"
          value={form.descripcion}
          onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
        />
        <input
          type="text"
          placeholder="Torre / Unidad"
          value={form.torre_unidad}
          onChange={(e) => setForm({ ...form, torre_unidad: e.target.value })}
        />
        <select
          value={form.categoria_id}
          onChange={(e) => setForm({ ...form, categoria_id: e.target.value })}
          required
        >
          <option value="" disabled>
            Selecciona categoría
          </option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>
        {editingId && (
          <select
            value={form.estado}
            onChange={(e) => setForm({ ...form, estado: e.target.value })}
          >
            {ESTADOS.map((estado) => (
              <option key={estado} value={estado}>
                {estado}
              </option>
            ))}
          </select>
        )}
        <div>
          <button type="submit">{editingId ? "Guardar" : "Crear reporte"}</button>
          {editingId && (
            <button type="button" onClick={cancelEdit}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      {formError && <p className="error">{formError}</p>}

      <h2>Filtrar</h2>
      <FiltrosReportes
        params={searchParams}
        categorias={categorias}
        estados={ESTADOS}
        onFiltrar={setSearchParams}
      />

      {loading && <p>Cargando...</p>}
      {error && <p className="error">{error}</p>}
      {deleteError && <p className="error">{deleteError}</p>}
      {estadoError && <p className="error">{estadoError}</p>}

      {!loading && !error && (
        <ul className="list">
          {reportes.map((reporte) => (
            <li key={reporte.id}>
              <div>
                <Link to={`/reportes/${reporte.id}`}>
                  <strong>{reporte.titulo}</strong>
                </Link>
                <span className={`badge badge-${reporte.estado}`}>{reporte.estado}</span>
                <div>
                  {categoriaNombre(reporte.categoria_id)}
                  {reporte.torre_unidad && ` · ${reporte.torre_unidad}`}
                </div>
              </div>
              {reporte.usuario_id === user?.id ? (
                <div className="list-actions">
                  <button type="button" onClick={() => startEdit(reporte)}>
                    Editar
                  </button>
                  <button type="button" onClick={() => handleDelete(reporte.id)}>
                    Eliminar
                  </button>
                </div>
              ) : (
                isAdmin && (
                  <div className="list-actions">
                    <select
                      aria-label="Cambiar estado del reporte"
                      value={reporte.estado}
                      onChange={(e) => handleCambiarEstado(reporte.id, e.target.value)}
                    >
                      {ESTADOS.map((estado) => (
                        <option key={estado} value={estado}>
                          {estado}
                        </option>
                      ))}
                    </select>
                  </div>
                )
              )}
            </li>
          ))}
          {reportes.length === 0 && <p>{consulta ? "Ningún reporte coincide con los filtros." : "No hay reportes todavía."}</p>}
        </ul>
      )}
    </div>
  );
}
