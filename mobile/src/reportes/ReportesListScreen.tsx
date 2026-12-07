import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import EstadoChip from './EstadoChip';
import { esAutor, UsuarioPermisos } from './permisos';
import { FiltrosReportes, ReportesService } from './reportesService';
import { Categoria, ESTADOS, ETIQUETA_ESTADO, Estado, Reporte } from './tipos';

type Props = {
  service: ReportesService;
  usuario: UsuarioPermisos;
  onAbrir: (reporte: Reporte) => void;
  onNuevo: () => void;
  activa?: boolean;
};

const TAMANO_PAGINA = 20;

// El backend exige una fecha real en formato AAAA-MM-DD.
export function fechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return false;
  }
  const valor = new Date(`${fecha}T00:00:00Z`);
  return !Number.isNaN(valor.getTime()) && valor.toISOString().slice(0, 10) === fecha;
}

export default function ReportesListScreen({
  service,
  usuario,
  onAbrir,
  onNuevo,
  activa = true,
}: Props) {
  const [reportes, setReportes] = useState<Reporte[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [hayMas, setHayMas] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [error, setError] = useState('');
  const peticionActual = useRef(0);

  // Borrador editable: la API solo se consulta al pulsar Buscar/Aplicar.
  const [borrador, setBorrador] = useState<FiltrosReportes>({});
  const [aplicados, setAplicados] = useState<FiltrosReportes>({});
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [errorFiltros, setErrorFiltros] = useState('');
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [categoriasConsultadas, setCategoriasConsultadas] = useState(false);
  const [cargandoCategorias, setCargandoCategorias] = useState(false);
  const [errorCategorias, setErrorCategorias] = useState('');

  function cambiarFiltro<K extends keyof FiltrosReportes>(campo: K, valor: FiltrosReportes[K]) {
    setBorrador(previo => ({ ...previo, [campo]: valor }));
    setErrorFiltros('');
  }

  const cargar = useCallback(async () => {
    const id = ++peticionActual.current;
    setError('');
    setCargandoMas(false);
    const resultado = await service.listar({ ...aplicados, page: 1, per_page: TAMANO_PAGINA });
    if (id !== peticionActual.current) {
      return;
    }
    if (resultado.ok) {
      setReportes(resultado.data);
      setPagina(1);
      setHayMas(resultado.data.length === TAMANO_PAGINA);
    } else {
      setError(resultado.error.mensaje);
    }
    setCargando(false);
    setRefrescando(false);
  }, [service, aplicados]);

  useEffect(() => {
    if (activa) {
      cargar();
    }
    // Evita que una respuesta atrasada sobrescriba otra busqueda o una pantalla desmontada.
    return () => { peticionActual.current += 1; };
  }, [activa, cargar]);

  const cargarCategorias = useCallback(async () => {
    setCargandoCategorias(true);
    setErrorCategorias('');
    const resultado = await service.listarCategorias();
    if (resultado.ok) {
      setCategorias(resultado.data);
    } else {
      setErrorCategorias(resultado.error.mensaje);
    }
    setCargandoCategorias(false);
  }, [service]);

  useEffect(() => {
    if (mostrarFiltros && !categoriasConsultadas) {
      setCategoriasConsultadas(true);
      cargarCategorias();
    }
  }, [mostrarFiltros, categoriasConsultadas, cargarCategorias]);

  function aplicarFiltros() {
    const desde = borrador.desde?.trim() ?? '';
    const hasta = borrador.hasta?.trim() ?? '';
    if (desde && !fechaValida(desde)) {
      setErrorFiltros('Desde debe ser una fecha válida (AAAA-MM-DD).');
      return;
    }
    if (hasta && !fechaValida(hasta)) {
      setErrorFiltros('Hasta debe ser una fecha válida (AAAA-MM-DD).');
      return;
    }
    if (desde && hasta && desde > hasta) {
      setErrorFiltros('Desde no puede ser posterior a Hasta.');
      return;
    }
    const nuevos: FiltrosReportes = {};
    if (borrador.q?.trim()) { nuevos.q = borrador.q.trim(); }
    if (borrador.estado) { nuevos.estado = borrador.estado; }
    if (borrador.categoria_id) { nuevos.categoria_id = borrador.categoria_id; }
    if (borrador.torre?.trim()) { nuevos.torre = borrador.torre.trim(); }
    if (desde) { nuevos.desde = desde; }
    if (hasta) { nuevos.hasta = hasta; }

    setErrorFiltros('');
    setCargando(true);
    setMostrarFiltros(false);
    if (JSON.stringify(nuevos) === JSON.stringify(aplicados)) {
      cargar();
    } else {
      setAplicados(nuevos);
    }
  }

  function limpiarFiltros() {
    setBorrador({});
    setErrorFiltros('');
    setCargando(true);
    if (Object.keys(aplicados).length === 0) {
      cargar();
    } else {
      setAplicados({});
    }
  }

  function reintentar() {
    setCargando(true);
    cargar();
  }

  function refrescar() {
    setRefrescando(true);
    cargar();
  }

  async function cargarMas() {
    if (cargandoMas || !hayMas || !activa) {
      return;
    }
    setCargandoMas(true);
    const id = ++peticionActual.current;
    const siguiente = pagina + 1;
    const resultado = await service.listar({ ...aplicados, page: siguiente, per_page: TAMANO_PAGINA });
    if (id !== peticionActual.current) {
      return;
    }
    if (resultado.ok) {
      setReportes(previos => {
        const vistos = new Set(previos.map(reporte => reporte.id));
        return [...previos, ...resultado.data.filter(reporte => !vistos.has(reporte.id))];
      });
      setPagina(siguiente);
      setHayMas(resultado.data.length === TAMANO_PAGINA);
    } else {
      setError(resultado.error.mensaje);
    }
    setCargandoMas(false);
  }

  const filtrosActivos = Object.keys(aplicados).length > 0;

  return (
    <View style={styles.pantalla}>
      <View style={styles.encabezado}>
        <Text style={styles.titulo} accessibilityRole="header">Reportes</Text>
        <Pressable testID="boton-nuevo" accessibilityRole="button"
          style={styles.botonNuevo} onPress={onNuevo}>
          <Text style={styles.textoBotonNuevo}>Nuevo reporte</Text>
        </Pressable>
      </View>

      <View style={styles.busqueda}>
        <TextInput
          testID="busqueda-texto"
          style={[styles.input, styles.busquedaInput]}
          placeholder="Buscar en título o descripción"
          placeholderTextColor="#6b7280"
          autoCorrect={false}
          value={borrador.q ?? ''}
          onChangeText={(texto: string) => cambiarFiltro('q', texto)}
          returnKeyType="search"
          onSubmitEditing={aplicarFiltros}
        />
        <Pressable testID="boton-buscar" accessibilityRole="button" style={styles.botonAccion}
          onPress={aplicarFiltros}>
          <Text style={styles.textoBlanco}>Buscar</Text>
        </Pressable>
      </View>
      <View style={styles.filaAcciones}>
        <Pressable testID="boton-filtros" accessibilityRole="button"
          style={styles.botonSecundario}
          onPress={() => setMostrarFiltros(visible => !visible)}>
          <Text style={styles.textoSecundario}>
            {mostrarFiltros ? 'Ocultar filtros' : 'Filtros avanzados'}
          </Text>
        </Pressable>
        {(filtrosActivos || Object.values(borrador).some(valor => valor !== '' && valor != null)) && (
          <Pressable testID="boton-limpiar-filtros" accessibilityRole="button"
            style={styles.botonSecundario} onPress={limpiarFiltros}>
            <Text style={styles.textoSecundario}>Limpiar filtros</Text>
          </Pressable>
        )}
      </View>

      {errorFiltros !== '' && (
        <Text testID="error-filtros" accessibilityRole="alert" style={styles.errorFiltros}>
          {errorFiltros}
        </Text>
      )}

      {mostrarFiltros && (
        <ScrollView style={styles.panelFiltros} contentContainerStyle={styles.panelContenido}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.etiqueta}>Estado</Text>
          <View style={styles.opciones}>
            <Opcion testID="filtro-estado-todos" texto="Todos"
              seleccionada={!borrador.estado} onPress={() => cambiarFiltro('estado', undefined)} />
            {ESTADOS.map(estado => (
              <Opcion key={estado} testID={`filtro-estado-${estado}`}
                texto={ETIQUETA_ESTADO[estado]} seleccionada={borrador.estado === estado}
                onPress={() => cambiarFiltro('estado', estado as Estado)} />
            ))}
          </View>

          <Text style={styles.etiqueta}>Categoría</Text>
          {cargandoCategorias && <ActivityIndicator testID="cargando-categorias-filtro" />}
          {errorCategorias !== '' && (
            <View>
              <Text testID="error-categorias-filtro" style={styles.error}>{errorCategorias}</Text>
              <Pressable testID="reintentar-categorias-filtro" onPress={() => cargarCategorias()}>
                <Text style={styles.textoSecundario}>Reintentar categorías</Text>
              </Pressable>
            </View>
          )}
          <View style={styles.opciones}>
            <Opcion testID="filtro-categoria-todas" texto="Todas"
              seleccionada={!borrador.categoria_id}
              onPress={() => cambiarFiltro('categoria_id', undefined)} />
            {categorias.map(categoria => (
              <Opcion key={categoria.id} testID={`filtro-categoria-${categoria.id}`}
                texto={categoria.nombre} seleccionada={borrador.categoria_id === categoria.id}
                onPress={() => cambiarFiltro('categoria_id', categoria.id)} />
            ))}
          </View>

          <Text style={styles.etiqueta}>Torre / unidad</Text>
          <TextInput testID="filtro-torre" style={styles.input}
            placeholder="Ej. Torre A o 201" placeholderTextColor="#6b7280"
            value={borrador.torre ?? ''} onChangeText={(texto: string) => cambiarFiltro('torre', texto)} />

          <Text style={styles.etiqueta}>Fecha de creación desde (AAAA-MM-DD)</Text>
          <TextInput testID="filtro-desde" style={styles.input}
            placeholder="2026-11-01" placeholderTextColor="#6b7280"
            autoCorrect={false} value={borrador.desde ?? ''}
            onChangeText={(texto: string) => cambiarFiltro('desde', texto)} />

          <Text style={styles.etiqueta}>Fecha de creación hasta (AAAA-MM-DD)</Text>
          <TextInput testID="filtro-hasta" style={styles.input}
            placeholder="2026-12-07" placeholderTextColor="#6b7280"
            autoCorrect={false} value={borrador.hasta ?? ''}
            onChangeText={(texto: string) => cambiarFiltro('hasta', texto)} />

          <Pressable testID="boton-aplicar-filtros" accessibilityRole="button"
            style={[styles.botonAccion, styles.aplicar]} onPress={aplicarFiltros}>
            <Text style={styles.textoBlanco}>Aplicar filtros</Text>
          </Pressable>
        </ScrollView>
      )}

      {filtrosActivos && !cargando && error === '' && (
        <Text testID="filtros-aplicados" style={styles.indicadorFiltros}>
          Resultados filtrados: {reportes.length}{hayMas ? '+' : ''}
        </Text>
      )}

      {cargando && (
        <View testID="cargando-listado" style={styles.centro}><ActivityIndicator /></View>
      )}
      {!cargando && error !== '' && (
        <View style={styles.bloqueError}>
          <Text testID="error-listado" style={styles.error} accessibilityRole="alert">{error}</Text>
          <Pressable testID="reintentar-listado" accessibilityRole="button"
            style={styles.botonSecundario} onPress={reintentar}>
            <Text style={styles.textoSecundario}>Reintentar</Text>
          </Pressable>
        </View>
      )}
      {!cargando && error === '' && reportes.length === 0 && (
        <Text testID="sin-reportes" style={styles.vacio}>
          {filtrosActivos
            ? 'No hay reportes que coincidan con los filtros seleccionados.'
            : 'Aún no hay reportes. Crea el primero con «Nuevo reporte».'}
        </Text>
      )}
      {!cargando && (
        <FlatList
          data={reportes}
          keyExtractor={reporte => String(reporte.id)}
          refreshing={refrescando}
          onRefresh={refrescar}
          contentContainerStyle={styles.lista}
          ListFooterComponent={hayMas ? (
            <Pressable testID="boton-cargar-mas" accessibilityRole="button"
              disabled={cargandoMas} style={styles.botonSecundario}
              onPress={() => cargarMas()}>
              <Text style={styles.textoSecundario}>
                {cargandoMas ? 'Cargando…' : 'Cargar más reportes'}
              </Text>
            </Pressable>
          ) : undefined}
          renderItem={({ item }) => (
            <Pressable testID={`reporte-${item.id}`} accessibilityRole="button"
              style={styles.tarjeta} onPress={() => onAbrir(item)}>
              <View style={styles.fila}>
                <Text style={styles.tituloReporte} numberOfLines={2}>{item.titulo}</Text>
                <EstadoChip estado={item.estado} />
              </View>
              {item.torre_unidad ? <Text style={styles.detalle}>{item.torre_unidad}</Text> : null}
              {esAutor(usuario, item) && (
                <Text testID={`mio-${item.id}`} style={styles.mio}>Tu reporte</Text>
              )}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

type OpcionProps = {
  key?: string | number;
  testID: string;
  texto: string;
  seleccionada: boolean;
  onPress: () => void;
};

function Opcion({ testID, texto, seleccionada, onPress }: OpcionProps) {
  return (
    <Pressable testID={testID} accessibilityRole="radio"
      accessibilityState={{ selected: seleccionada }}
      style={[styles.opcion, seleccionada && styles.opcionSeleccionada]}
      onPress={onPress}>
      <Text style={[styles.textoOpcion, seleccionada && styles.textoOpcionSeleccionada]}>
        {texto}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: '#ffffff' },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, paddingBottom: 8 },
  titulo: { fontSize: 24, fontWeight: '700', color: '#111827' },
  botonNuevo: { backgroundColor: '#1d4ed8', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10 },
  textoBotonNuevo: { color: '#ffffff', fontSize: 14, fontWeight: '600' },
  busqueda: { flexDirection: 'row', paddingHorizontal: 20, paddingTop: 8, gap: 8 },
  busquedaInput: { flex: 1, minWidth: 0 },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, fontSize: 14, color: '#111827' },
  botonAccion: { backgroundColor: '#1d4ed8', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 11, justifyContent: 'center', alignItems: 'center' },
  textoBlanco: { color: '#ffffff', fontSize: 14, fontWeight: '600' },
  filaAcciones: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 8 },
  botonSecundario: { paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center' },
  textoSecundario: { color: '#1d4ed8', fontSize: 14, fontWeight: '600' },
  errorFiltros: { color: '#b91c1c', fontSize: 13, paddingHorizontal: 20, paddingVertical: 4 },
  panelFiltros: { marginHorizontal: 20, maxHeight: 290, borderColor: '#e5e7eb', borderWidth: 1, borderRadius: 10 },
  panelContenido: { padding: 12, paddingBottom: 16 },
  etiqueta: { color: '#374151', fontSize: 13, fontWeight: '600', marginTop: 8, marginBottom: 6 },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcion: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  opcionSeleccionada: { backgroundColor: '#1d4ed8', borderColor: '#1d4ed8' },
  textoOpcion: { color: '#374151', fontSize: 13 },
  textoOpcionSeleccionada: { color: '#ffffff', fontWeight: '600' },
  aplicar: { marginTop: 16 },
  indicadorFiltros: { color: '#374151', paddingHorizontal: 20, paddingVertical: 4, fontSize: 13 },
  centro: { padding: 32, alignItems: 'center' },
  bloqueError: { paddingHorizontal: 20, paddingVertical: 12 },
  error: { color: '#b91c1c', fontSize: 14 },
  vacio: { color: '#6b7280', fontSize: 15, paddingHorizontal: 20, paddingTop: 16 },
  lista: { padding: 20, paddingTop: 8, gap: 10 },
  tarjeta: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 14, backgroundColor: '#ffffff' },
  fila: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  tituloReporte: { flex: 1, fontSize: 16, fontWeight: '600', color: '#111827' },
  detalle: { color: '#6b7280', fontSize: 13, marginTop: 6 },
  mio: { color: '#1d4ed8', fontSize: 12, fontWeight: '600', marginTop: 6 },
});
