/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import ReportesListScreen, { fechaValida } from '../../src/reportes/ReportesListScreen';
import { ReportesService } from '../../src/reportes/reportesService';
import { crearService, existe, porId, Renderer, reporteBase, tocar } from '../../test-utils/ayudas';

async function esperarListas() {
  await ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 80));
  });
}

async function montar(service: ReportesService) {
  let renderer!: Renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <ReportesListScreen
        service={service} usuario={{ id: 1, rol: 'residente' }}
        onAbrir={jest.fn()} onNuevo={jest.fn()} />,
    );
  });
  await esperarListas();
  return renderer;
}

async function escribir(renderer: Renderer, campo: string, valor: string) {
  await ReactTestRenderer.act(async () => {
    porId(renderer, campo).props.onChangeText(valor);
  });
}

async function desmontar(renderer: Renderer) {
  await ReactTestRenderer.act(async () => { renderer.unmount(); });
}

describe('SCRUM-226: pantalla de búsqueda y filtros', () => {
  test('valida fechas reales en formato AAAA-MM-DD', () => {
    expect(fechaValida('2026-12-07')).toBe(true);
    expect(fechaValida('2026-02-30')).toBe(false);
    expect(fechaValida('07-12-2026')).toBe(false);
  });

  test('envía texto al servicio solo después de pulsar Buscar', async () => {
    const listar = jest.fn(async () => ({ ok: true as const, data: [reporteBase] }));
    const renderer = await montar(crearService({ listar }));
    expect(listar).toHaveBeenCalledTimes(1);
    await escribir(renderer, 'busqueda-texto', 'ascensor');
    expect(listar).toHaveBeenCalledTimes(1);
    await tocar(renderer, 'boton-buscar');
    expect(listar).toHaveBeenCalledWith(expect.objectContaining({
      q: 'ascensor', page: 1, per_page: 20,
    }));
    await desmontar(renderer);
  });

  test('combina estado, categoría, torre y fechas al aplicar', async () => {
    const listar = jest.fn(async () => ({ ok: true as const, data: [reporteBase] }));
    const renderer = await montar(crearService({ listar }));
    await tocar(renderer, 'boton-filtros');
    await esperarListas();
    await tocar(renderer, 'filtro-estado-pendiente');
    await tocar(renderer, 'filtro-categoria-1');
    await escribir(renderer, 'filtro-torre', 'Torre A');
    await escribir(renderer, 'filtro-desde', '2026-11-01');
    await escribir(renderer, 'filtro-hasta', '2026-12-07');
    await tocar(renderer, 'boton-aplicar-filtros');
    expect(listar).toHaveBeenCalledWith(expect.objectContaining({
      estado: 'pendiente', categoria_id: 1, torre: 'Torre A',
      desde: '2026-11-01', hasta: '2026-12-07',
    }));
    await desmontar(renderer);
  });

  test('impide consultar si la fecha Desde es inválida', async () => {
    const listar = jest.fn(async () => ({ ok: true as const, data: [reporteBase] }));
    const renderer = await montar(crearService({ listar }));
    await tocar(renderer, 'boton-filtros');
    await escribir(renderer, 'filtro-desde', 'ayer');
    await tocar(renderer, 'boton-aplicar-filtros');
    expect(existe(renderer, 'error-filtros')).toBe(true);
    expect(listar).toHaveBeenCalledTimes(1);
    await desmontar(renderer);
  });
});
