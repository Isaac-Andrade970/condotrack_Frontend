import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { Metricas, MetricasService } from './metricasService';

type Props = {
  service: MetricasService;
  rol?: string | null;
  activa?: boolean;
};

export default function MetricasScreen({ service, rol, activa = true }: Props) {
  const permitido = rol === 'administrador';
  const [datos, setDatos] = useState<Metricas | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const peticionActual = useRef(0);

  const cargar = useCallback(async () => {
    if (!permitido) {
      return;
    }
    const id = ++peticionActual.current;
    setCargando(true);
    setError('');
    const respuesta = await service.obtener();
    if (id !== peticionActual.current) {
      return;
    }
    if (respuesta.ok) {
      setDatos(respuesta.data);
    } else {
      setDatos(null);
      setError(respuesta.error.mensaje);
    }
    setCargando(false);
  }, [permitido, service]);

  useEffect(() => {
    if (activa && permitido) {
      cargar();
    }
    return () => { peticionActual.current += 1; };
  }, [activa, permitido, cargar]);

  if (!permitido) {
    return (
      <View style={styles.pantalla}>
        <Text testID="metricas-sin-permiso" style={styles.error} accessibilityRole="alert">
          Solo administradores pueden consultar las métricas.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.pantalla} contentContainerStyle={styles.contenido}>
      <View style={styles.encabezado}>
        <Text accessibilityRole="header" style={styles.titulo}>Métricas de reportes</Text>
        <Pressable testID="actualizar-metricas" accessibilityRole="button"
          style={styles.boton} onPress={cargar} disabled={cargando}>
          <Text style={styles.textoBoton}>Actualizar</Text>
        </Pressable>
      </View>

      {cargando && <ActivityIndicator testID="cargando-metricas" style={styles.indicador} />}

      {error !== '' && (
        <View>
          <Text testID="error-metricas" style={styles.error} accessibilityRole="alert">{error}</Text>
          <Pressable testID="reintentar-metricas" accessibilityRole="button"
            style={styles.reintentar} onPress={cargar}>
            <Text style={styles.textoReintentar}>Reintentar</Text>
          </Pressable>
        </View>
      )}

      {!cargando && !error && datos && (
        <View>
          <Text style={styles.seccion}>Total de reportes</Text>
          <View style={styles.tarjetaTotal}>
            <Text testID="metricas-total" style={styles.total}>{datos.total}</Text>
          </View>

          <Text style={styles.seccion}>Por estado</Text>
          <View style={styles.fila}>
            <Resumen testID="metricas-pendientes" etiqueta="Pendientes" total={datos.por_estado.pendiente} />
            <Resumen testID="metricas-en-progreso" etiqueta="En progreso" total={datos.por_estado.en_progreso} />
            <Resumen testID="metricas-resueltos" etiqueta="Resueltos" total={datos.por_estado.resuelto} />
          </View>

          <Text style={styles.seccion}>Por categoría</Text>
          {datos.por_categoria.length === 0 ? (
            <Text testID="metricas-sin-categorias" style={styles.muted}>No hay categorías registradas.</Text>
          ) : (
            datos.por_categoria.map((item, indice) => (
              <View key={`${item.categoria}-${indice}`} style={styles.categoria}>
                <Text style={styles.categoriaNombre}>{item.categoria}</Text>
                <Text style={styles.categoriaTotal}>{item.total}</Text>
              </View>
            ))
          )}
        </View>
      )}
    </ScrollView>
  );
}

function Resumen({ testID, etiqueta, total }: { testID: string; etiqueta: string; total: number }) {
  return (
    <View style={styles.tarjetaEstado}>
      <Text style={styles.estadoEtiqueta}>{etiqueta}</Text>
      <Text testID={testID} style={styles.estadoTotal}>{total}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: '#ffffff' },
  contenido: { padding: 20, paddingBottom: 50 },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  titulo: { flex: 1, color: '#111827', fontWeight: '700', fontSize: 23 },
  boton: { backgroundColor: '#1d4ed8', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8 },
  textoBoton: { color: '#ffffff', fontWeight: '600' },
  indicador: { marginTop: 25 },
  error: { color: '#b91c1c', marginTop: 24, fontSize: 15 },
  reintentar: { paddingVertical: 12 },
  textoReintentar: { color: '#1d4ed8', fontWeight: '600' },
  seccion: { fontWeight: '700', fontSize: 17, color: '#111827', marginTop: 24, marginBottom: 12 },
  tarjetaTotal: { backgroundColor: '#eff6ff', padding: 24, borderRadius: 12, alignItems: 'center' },
  total: { fontSize: 38, fontWeight: '800', color: '#1d4ed8' },
  fila: { flexDirection: 'row', gap: 8 },
  tarjetaEstado: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 8 },
  estadoEtiqueta: { color: '#374151', fontSize: 12 },
  estadoTotal: { color: '#111827', fontSize: 24, fontWeight: '700', marginTop: 8 },
  categoria: { flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1,
    borderColor: '#e5e7eb', paddingVertical: 11 },
  categoriaNombre: { flex: 1, color: '#111827', fontSize: 15 },
  categoriaTotal: { color: '#1d4ed8', fontWeight: '700', fontSize: 15 },
  muted: { color: '#6b7280', fontSize: 14 },
});
