import { repartirErroresDeApi } from './errores';
import { Categoria, DatosReporte, ErroresCampos, Estado, Reporte } from './tipos';

// El cliente HTTP devuelve tambien las respuestas 4xx/5xx; solo rechaza por red.
export type HttpMetodo = 'GET' | 'POST' | 'PATCH' | 'DELETE';
export type HttpRespuesta = { status: number; data: unknown };
export interface Http {
  request(metodo: HttpMetodo, ruta: string, cuerpo?: unknown): Promise<HttpRespuesta>;
}

export type ErrorApi = {
  status: number;
  mensaje: string;
  campos: ErroresCampos;
};

export type Resultado<T> = { ok: true; data: T } | { ok: false; error: ErrorApi };

// Contrato de SCRUM-224 (backend PR #63). Todos los filtros son opcionales.
export type FiltrosReportes = {
  q?: string;
  estado?: Estado;
  categoria_id?: number;
  torre?: string;
  desde?: string; // AAAA-MM-DD
  hasta?: string; // AAAA-MM-DD
  page?: number;
  per_page?: number;
};

export type ReportesService = {
  listarCategorias(): Promise<Resultado<Categoria[]>>;
  crear(datos: DatosReporte): Promise<Resultado<Reporte>>;
  actualizar(id: number, datos: DatosReporte): Promise<Resultado<Reporte>>;
  // Sin filtros sigue haciendo GET /reportes como en Tarea 2.
  listar(filtros?: FiltrosReportes): Promise<Resultado<Reporte[]>>;
  obtener(id: number): Promise<Resultado<Reporte>>;
  cambiarEstado(id: number, estado: Estado): Promise<Resultado<Reporte>>;
  eliminar(id: number): Promise<Resultado<null>>;
};

// Evita interpolar valores sin codificar y omite filtros vacios.
export function rutaDeListado(filtros: FiltrosReportes = {}): string {
  const pares: Array<[string, string]> = [];
  const claves: Array<keyof FiltrosReportes> = [
    'q', 'estado', 'categoria_id', 'torre', 'desde', 'hasta', 'page', 'per_page',
  ];

  for (const clave of claves) {
    const valor = filtros[clave];
    if (valor === undefined || valor === null || String(valor).trim() === '') {
      continue;
    }
    pares.push([clave, String(valor).trim()]);
  }

  if (!pares.length) {
    return '/reportes';
  }
  const query = pares
    .map(([clave, valor]) => `${encodeURIComponent(clave)}=${encodeURIComponent(valor)}`)
    .join('&');
  return `/reportes?${query}`;
}

function textos(valor: unknown): string[] {
  return Array.isArray(valor) ? valor.filter(v => typeof v === 'string') : [];
}

function errorDeRespuesta({ status, data }: HttpRespuesta): ErrorApi {
  const cuerpo = (data ?? {}) as { error?: unknown; errors?: unknown };

  if (status === 422) {
    const mensajes = textos(cuerpo.errors);
    const { campos, generales } = repartirErroresDeApi(mensajes);
    return {
      status,
      campos,
      mensaje: generales[0] ?? 'Revisa los campos marcados.',
    };
  }
  if (status === 403) {
    const mensaje = typeof cuerpo.error === 'string' ? cuerpo.error : '';
    return { status, campos: {}, mensaje: mensaje || 'No tienes permiso para esta acción.' };
  }
  if (status === 404) {
    return { status, campos: {}, mensaje: 'El reporte ya no existe.' };
  }
  if (status === 401) {
    return { status, campos: {}, mensaje: 'Tu sesión expiró. Vuelve a iniciar sesión.' };
  }
  return { status, campos: {}, mensaje: 'Ocurrió un error en el servidor. Intenta de nuevo.' };
}

async function pedir<T>(
  http: Http,
  metodo: HttpMetodo,
  ruta: string,
  cuerpo?: unknown,
): Promise<Resultado<T>> {
  let respuesta: HttpRespuesta;
  try {
    respuesta = await http.request(metodo, ruta, cuerpo);
  } catch {
    return {
      ok: false,
      error: {
        status: 0,
        campos: {},
        mensaje: 'No hay conexión. Revisa tu internet e intenta de nuevo.',
      },
    };
  }

  if (respuesta.status >= 200 && respuesta.status < 300) {
    return { ok: true, data: respuesta.data as T };
  }
  return { ok: false, error: errorDeRespuesta(respuesta) };
}

function cuerpoDe(datos: DatosReporte, incluirEstado: boolean) {
  const cuerpo = {
    titulo: datos.titulo.trim(),
    descripcion: datos.descripcion.trim(),
    torre_unidad: datos.torre_unidad.trim(),
    categoria_id: datos.categoria_id,
  };
  return incluirEstado ? { ...cuerpo, estado: datos.estado } : cuerpo;
}

async function sinCuerpo(promesa: Promise<Resultado<unknown>>): Promise<Resultado<null>> {
  const resultado = await promesa;
  return resultado.ok ? { ok: true, data: null } : resultado;
}

export function crearReportesService(http: Http): ReportesService {
  return {
    listarCategorias: () => pedir<Categoria[]>(http, 'GET', '/categorias'),
    crear: datos => pedir<Reporte>(http, 'POST', '/reportes', cuerpoDe(datos, false)),
    actualizar: (id, datos) =>
      pedir<Reporte>(http, 'PATCH', `/reportes/${id}`, cuerpoDe(datos, true)),
    listar: filtros => pedir<Reporte[]>(http, 'GET', rutaDeListado(filtros)),
    obtener: id => pedir<Reporte>(http, 'GET', `/reportes/${id}`),
    cambiarEstado: (id, estado) =>
      pedir<Reporte>(http, 'PATCH', `/reportes/${id}`, { estado }),
    eliminar: id => sinCuerpo(pedir<unknown>(http, 'DELETE', `/reportes/${id}`)),
  };
}
