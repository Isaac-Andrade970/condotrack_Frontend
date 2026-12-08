import { crearMetricasService } from '../../src/metricas/metricasService';
import type { Http } from '../../src/reportes/reportesService';

const datos = {
  total: 3,
  por_estado: { pendiente: 1, en_progreso: 1, resuelto: 1 },
  por_categoria: [{ categoria: 'Ascensores', total: 3 }],
};

function simular(status: number, data: unknown) {
  const request = jest.fn(async () => ({ status, data }));
  return { service: crearMetricasService({ request }), request };
}

describe('SCRUM-231 servicio de métricas', () => {
  test('consulta GET /metricas y conserva los conteos', async () => {
    const { service, request } = simular(200, datos);
    expect(await service.obtener()).toEqual({ ok: true, data: datos });
    expect(request).toHaveBeenCalledWith('GET', '/metricas');
  });

  test('rechaza una respuesta 200 con estructura inesperada', async () => {
    const { service } = simular(200, []);
    const respuesta = await service.obtener();
    expect(respuesta.ok).toBe(false);
  });

  test('un residente recibe el mensaje de permisos (403)', async () => {
    const { service } = simular(403, {});
    const respuesta = await service.obtener();
    expect(!respuesta.ok && respuesta.error.status).toBe(403);
  });

  test('la falta de sesión conserva el 401', async () => {
    const { service } = simular(401, {});
    const respuesta = await service.obtener();
    expect(!respuesta.ok && respuesta.error.status).toBe(401);
  });

  test('si el servidor no tiene el endpoint, informa que falta (404)', async () => {
    const { service } = simular(404, {});
    const respuesta = await service.obtener();
    expect(!respuesta.ok && respuesta.error.mensaje).toContain('todavía');
  });

  test('sin conexión devuelve un error legible', async () => {
    const http: Http = { request: jest.fn(async () => { throw new Error('Network'); }) };
    const respuesta = await crearMetricasService(http).obtener();
    expect(!respuesta.ok && respuesta.error.status).toBe(0);
  });
});
