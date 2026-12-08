/**
 * @format
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import MetricasScreen from '../../src/metricas/MetricasScreen';
import type { MetricasService } from '../../src/metricas/metricasService';
import { existe, porId, textoDe, tocar } from '../../test-utils/ayudas';

const datos = {
  total: 3,
  por_estado: { pendiente: 1, en_progreso: 1, resuelto: 1 },
  por_categoria: [{ categoria: 'Ascensores', total: 2 }, { categoria: 'Filtraciones', total: 1 }],
};

async function montar(service: MetricasService, rol = 'administrador') {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<MetricasScreen service={service} rol={rol} />);
  });
  return renderer;
}

describe('SCRUM-231 pantalla de métricas', () => {
  test('administrador ve total, estados y categorías', async () => {
    const service: MetricasService = {
      obtener: jest.fn(async () => ({ ok: true as const, data: datos })),
    };
    const renderer = await montar(service);
    expect(textoDe(porId(renderer, 'metricas-total'))).toContain('3');
    expect(textoDe(porId(renderer, 'metricas-pendientes'))).toContain('1');
    expect(textoDe(porId(renderer, 'metricas-en-progreso'))).toContain('1');
    expect(textoDe(porId(renderer, 'metricas-resueltos'))).toContain('1');
    expect(service.obtener).toHaveBeenCalledTimes(1);
  });

  test('residente no puede abrir métricas ni hace solicitudes', async () => {
    const service: MetricasService = {
      obtener: jest.fn(async () => ({ ok: true as const, data: datos })),
    };
    const renderer = await montar(service, 'residente');
    expect(existe(renderer, 'metricas-sin-permiso')).toBe(true);
    expect(service.obtener).not.toHaveBeenCalled();
  });

  test('error de red muestra reintento y luego permite visualizar datos', async () => {
    const obtener = jest.fn()
      .mockResolvedValueOnce({ ok: false, error: { status: 0, campos: {}, mensaje: 'Sin conexión' } })
      .mockResolvedValueOnce({ ok: true, data: datos });
    const renderer = await montar({ obtener });
    expect(textoDe(porId(renderer, 'error-metricas'))).toContain('Sin conexión');
    await tocar(renderer, 'reintentar-metricas');
    expect(obtener).toHaveBeenCalledTimes(2);
    expect(textoDe(porId(renderer, 'metricas-total'))).toContain('3');
  });
});
