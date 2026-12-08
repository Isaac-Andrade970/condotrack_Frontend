import type { Http, Resultado } from '../reportes/reportesService';
import type { Estado } from '../reportes/tipos';

export type Metricas = {
  total: number;
  por_estado: Record<Estado, number>;
  por_categoria: Array<{ categoria: string; total: number }>;
};

export type MetricasService = {
  obtener(): Promise<Resultado<Metricas>>;
};

function sonMetricas(valor: unknown): valor is Metricas {
  if (!valor || typeof valor !== 'object') {
    return false;
  }
  const datos = valor as Partial<Metricas>;
  const estados = datos.por_estado;
  return (
    typeof datos.total === 'number' &&
    Number.isFinite(datos.total) &&
    !!estados &&
    typeof estados.pendiente === 'number' &&
    typeof estados.en_progreso === 'number' &&
    typeof estados.resuelto === 'number' &&
    Array.isArray(datos.por_categoria) &&
    datos.por_categoria.every(
      item => item && typeof item.categoria === 'string' && typeof item.total === 'number',
    )
  );
}

export function crearMetricasService(http: Http): MetricasService {
  return {
    async obtener(): Promise<Resultado<Metricas>> {
      try {
        const respuesta = await http.request('GET', '/metricas');
        if (respuesta.status === 200) {
          if (sonMetricas(respuesta.data)) {
            return { ok: true, data: respuesta.data };
          }
          return {
            ok: false,
            error: { status: 200, campos: {}, mensaje: 'La respuesta de métricas no tiene el formato esperado.' },
          };
        }
        if (respuesta.status === 401) {
          return {
            ok: false,
            error: { status: 401, campos: {}, mensaje: 'Tu sesión expiró. Vuelve a iniciar sesión.' },
          };
        }
        if (respuesta.status === 403) {
          return {
            ok: false,
            error: { status: 403, campos: {}, mensaje: 'Solo administradores pueden consultar las métricas.' },
          };
        }
        if (respuesta.status === 404) {
          return {
            ok: false,
            error: { status: 404, campos: {}, mensaje: 'Las métricas todavía no están disponibles en el servidor.' },
          };
        }
        return {
          ok: false,
          error: { status: respuesta.status, campos: {}, mensaje: 'No se pudieron cargar las métricas. Intenta de nuevo.' },
        };
      } catch {
        return {
          ok: false,
          error: { status: 0, campos: {}, mensaje: 'No hay conexión. Revisa tu internet e intenta de nuevo.' },
        };
      }
    },
  };
}
