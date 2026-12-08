// Barra de filtros de reportes. Los valores viven en la URL: al enviar se
// reescribe la consulta y ReportesPage vuelve a pedir el listado.
export default function FiltrosReportes({ params, categorias, estados, onFiltrar }) {
  function handleSubmit(e) {
    e.preventDefault();
    const datos = new FormData(e.target);
    onFiltrar(Object.fromEntries([...datos].filter(([, valor]) => valor.trim() !== "")));
  }

  return (
    // key: si cambia la URL (limpiar o botón atrás), los campos se reinician.
    <form key={params.toString()} onSubmit={handleSubmit} className="stacked-form">
      <input name="q" placeholder="Buscar en título o descripción" defaultValue={params.get("q") ?? ""} />
      <select name="estado" aria-label="Estado" defaultValue={params.get("estado") ?? ""}>
        <option value="">Todos los estados</option>
        {estados.map((estado) => (
          <option key={estado} value={estado}>{estado}</option>
        ))}
      </select>
      <select
        key={categorias.length}
        name="categoria_id"
        aria-label="Categoría"
        defaultValue={params.get("categoria_id") ?? ""}
      >
        <option value="">Todas las categorías</option>
        {categorias.map((c) => (
          <option key={c.id} value={c.id}>{c.nombre}</option>
        ))}
      </select>
      <input name="torre" placeholder="Torre / Unidad" defaultValue={params.get("torre") ?? ""} />
      <label>
        Desde <input type="date" name="desde" defaultValue={params.get("desde") ?? ""} />
      </label>
      <label>
        Hasta <input type="date" name="hasta" defaultValue={params.get("hasta") ?? ""} />
      </label>
      <div>
        <button type="submit">Filtrar</button>
        <button type="button" onClick={() => onFiltrar({})}>Limpiar</button>
      </div>
    </form>
  );
}
