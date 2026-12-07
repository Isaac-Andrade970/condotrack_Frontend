import { crearReportesService, Http, rutaDeListado } from '../../src/reportes/reportesService';
import { reporteBase } from '../../test-utils/ayudas';

function servicioMock() {
  const request = jest.fn(async () => ({ status: 200, data: [reporteBase] }));
  const http: Http = { request };
  return { request, service: crearReportesService(http) };
}

describe('SCRUM-226: filtros GET /reportes', () => {
  test('sin filtros conserva GET /reportes', async () => {
    const { request, service } = servicioMock();
    await service.listar();
    expect(request).toHaveBeenCalledWith('GET', '/reportes', undefined);
  });

  test('codifica correctamente la búsqueda con caracteres especiales', () => {
    expect(rutaDeListado({ q: 'agua & gas / 3' })).toBe('/reportes?q=agua%20%26%20gas%20%2F%203');
  });

  test('combina estado, categoría y torre en la ruta', async () => {
    const { request, service } = servicioMock();
    await service.listar({ estado: 'pendiente', categoria_id: 2, torre: 'Torre A' });
    expect(request).toHaveBeenCalledWith(
      'GET',
      '/reportes?estado=pendiente&categoria_id=2&torre=Torre%20A',
      undefined,
    );
  });

  test('admite rango de fechas y paginación simultáneamente', async () => {
    const { request, service } = servicioMock();
    await service.listar({ desde: '2026-11-01', hasta: '2026-12-07', page: 2, per_page: 20 });
    expect(request).toHaveBeenCalledWith(
      'GET',
      '/reportes?desde=2026-11-01&hasta=2026-12-07&page=2&per_page=20',
      undefined,
    );
  });

  test('omite filtros vacíos y mantiene la respuesta de la API', async () => {
    const { request, service } = servicioMock();
    const resultado = await service.listar({ q: '  ', torre: '' });
    expect(request).toHaveBeenCalledWith('GET', '/reportes', undefined);
    expect(resultado).toEqual({ ok: true, data: [reporteBase] });
  });

  test('muestra la razón de validación 422 cuando el backend rechaza una fecha', async () => {
    const http: Http = {
      request: jest.fn(async () => ({ status: 422, data: { errors: ['Desde no es una fecha válida'] } })),
    };
    const resultado = await crearReportesService(http).listar({ desde: 'ayer' });
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) {
      expect(resultado.error.mensaje).toContain('Desde');
    }
  });
});
