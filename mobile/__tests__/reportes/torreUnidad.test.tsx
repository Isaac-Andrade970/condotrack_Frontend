/**
 * @format
 */

// Torre/unidad en la app móvil: se muestra en el listado y se edita desde el
// formulario (y llega a la API). El detalle y el filtro por torre ya tienen tests
// en ReporteDetailScreen.test.tsx y filtrosPantalla.test.tsx.

import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import ReporteFormScreen from '../../src/reportes/ReporteFormScreen';
import ReportesListScreen from '../../src/reportes/ReportesListScreen';
import { crearReportesService, Http, ReportesService } from '../../src/reportes/reportesService';
import { DatosReporte, Reporte } from '../../src/reportes/tipos';
import {
  crearService,
  existe,
  porId,
  Renderer,
  reporteBase,
  textoDe,
  tocar,
} from '../../test-utils/ayudas';

const usuario = { id: 1, rol: 'residente' };

const conTorre: Reporte = { ...reporteBase, id: 1, titulo: 'Ascensor detenido', torre_unidad: 'Torre A' };
const otraTorre: Reporte = { ...reporteBase, id: 2, titulo: 'Filtración', torre_unidad: 'B-3' };
const sinTorre: Reporte = { ...reporteBase, id: 3, titulo: 'Luz quemada', torre_unidad: null };

async function escribir(renderer: Renderer, testID: string, texto: string) {
  await ReactTestRenderer.act(async () => {
    porId(renderer, testID).props.onChangeText(texto);
  });
}

function cantidadDeTextos(renderer: Renderer, testID: string): number {
  return porId(renderer, testID).findAll(n => (n.type as string) === 'Text').length;
}

// El listado pinta sus filas en un tick posterior: se espera hasta que aparezca la fila.
async function montarLista(reportes: Reporte[]) {
  const service = crearService({
    listar: jest.fn(async () => ({ ok: true as const, data: reportes })),
  });
  let renderer!: Renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <ReportesListScreen
        service={service}
        usuario={usuario}
        onAbrir={jest.fn()}
        onNuevo={jest.fn()}
        activa
      />,
    );
  });
  for (let intento = 0; intento < 20 && !existe(renderer, `reporte-${reportes[0].id}`); intento++) {
    await ReactTestRenderer.act(async () => {
      await new Promise<void>(resolver => setTimeout(resolver, 10));
    });
  }
  return renderer;
}

async function montarFormulario(service: ReportesService, reporte?: Reporte) {
  const onGuardado = jest.fn();
  let renderer!: Renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <ReporteFormScreen
        service={service}
        reporte={reporte}
        onGuardado={onGuardado}
        onCancelar={jest.fn()}
      />,
    );
  });
  return { renderer, onGuardado };
}

describe('torre/unidad en el listado', () => {
  test('cada reporte muestra su torre/unidad', async () => {
    const renderer = await montarLista([conTorre, otraTorre, sinTorre]);

    expect(textoDe(porId(renderer, 'reporte-1'))).toContain('Torre A');
    expect(textoDe(porId(renderer, 'reporte-2'))).toContain('B-3');
  });

  test('un reporte sin torre no muestra texto de relleno ni "null"', async () => {
    const renderer = await montarLista([conTorre, sinTorre]);

    const sinTorreTexto = textoDe(porId(renderer, 'reporte-3'));
    expect(sinTorreTexto).toContain('Luz quemada');
    expect(sinTorreTexto).not.toMatch(/null|undefined/);
    // Con torre hay una línea más (título, estado, torre y "Tu reporte") que sin ella.
    expect(cantidadDeTextos(renderer, 'reporte-1')).toBe(cantidadDeTextos(renderer, 'reporte-3') + 1);
  });
});

describe('torre/unidad al editar un reporte', () => {
  let alerta: jest.SpyInstance;

  beforeEach(() => {
    alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    alerta.mockRestore();
  });

  test('el formulario de edición trae la torre/unidad actual', async () => {
    const { renderer } = await montarFormulario(crearService(), conTorre);

    expect(porId(renderer, 'campo-torre_unidad').props.value).toBe('Torre A');
  });

  test('al crear, el campo de torre/unidad empieza vacío', async () => {
    const { renderer } = await montarFormulario(crearService());

    expect(porId(renderer, 'campo-torre_unidad').props.value).toBe('');
  });

  test('al cambiar la torre se envía el valor nuevo y se confirma la actualización', async () => {
    const guardado = { ...conTorre, torre_unidad: 'Torre B - 12' };
    const service = crearService({
      actualizar: jest.fn(async () => ({ ok: true as const, data: guardado })),
    });
    const { renderer, onGuardado } = await montarFormulario(service, conTorre);

    await escribir(renderer, 'campo-torre_unidad', 'Torre B - 12');
    await tocar(renderer, 'boton-guardar');

    expect(service.actualizar).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ titulo: 'Ascensor detenido', torre_unidad: 'Torre B - 12' }),
    );
    expect(alerta.mock.calls[0][0]).toBe('Reporte actualizado');

    alerta.mock.calls[0][2][0].onPress();

    expect(onGuardado).toHaveBeenCalledWith(guardado, 'actualizado');
  });

  test('si no se toca la torre, se conserva la que tenía', async () => {
    const service = crearService();
    const { renderer } = await montarFormulario(service, conTorre);

    await escribir(renderer, 'campo-titulo', 'Ascensor detenido otra vez');
    await tocar(renderer, 'boton-guardar');

    expect(service.actualizar).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ titulo: 'Ascensor detenido otra vez', torre_unidad: 'Torre A' }),
    );
  });

  test('la torre es opcional: se puede dejar vacía al editar', async () => {
    const service = crearService();
    const { renderer } = await montarFormulario(service, conTorre);

    await escribir(renderer, 'campo-torre_unidad', '');
    await tocar(renderer, 'boton-guardar');

    expect(service.actualizar).toHaveBeenCalledWith(1, expect.objectContaining({ torre_unidad: '' }));
    expect(existe(renderer, 'error-torre_unidad')).toBe(false);
  });

  test('al crear un reporte se envía la torre/unidad escrita', async () => {
    const service = crearService();
    const { renderer } = await montarFormulario(service);

    await escribir(renderer, 'campo-titulo', 'Ruido en pasillo');
    await tocar(renderer, 'categoria-2');
    await escribir(renderer, 'campo-torre_unidad', 'Torre C');
    await tocar(renderer, 'boton-guardar');

    expect(service.crear).toHaveBeenCalledWith(
      expect.objectContaining({ titulo: 'Ruido en pasillo', categoria_id: 2, torre_unidad: 'Torre C' }),
    );
  });

  test('un error 422 de la torre se muestra junto al campo y se borra al corregir', async () => {
    const service = crearService({
      actualizar: jest.fn(async () => ({
        ok: false as const,
        error: {
          status: 422,
          mensaje: 'Revisa los campos marcados.',
          campos: { torre_unidad: 'La torre o unidad es demasiado larga' },
        },
      })),
    });
    const { renderer, onGuardado } = await montarFormulario(service, conTorre);

    await tocar(renderer, 'boton-guardar');

    expect(textoDe(porId(renderer, 'error-torre_unidad'))).toBe('La torre o unidad es demasiado larga');
    expect(alerta).not.toHaveBeenCalled();
    expect(onGuardado).not.toHaveBeenCalled();

    await escribir(renderer, 'campo-torre_unidad', 'Torre A');

    expect(existe(renderer, 'error-torre_unidad')).toBe(false);
  });
});

describe('torre/unidad en la API (servicio)', () => {
  const datos: DatosReporte = {
    titulo: 'Ascensor detenido',
    descripcion: '',
    torre_unidad: '  Torre D  ',
    categoria_id: 1,
    estado: 'pendiente',
  };

  function servicioCon(data: unknown) {
    const request = jest.fn(() => Promise.resolve({ status: 200, data }));
    const http: Http = { request };
    return { service: crearReportesService(http), request };
  }

  test('actualizar envía la torre/unidad sin espacios sobrantes', async () => {
    const { service, request } = servicioCon({ ...conTorre, torre_unidad: 'Torre D' });

    const resultado = await service.actualizar(1, datos);

    expect(request).toHaveBeenCalledWith(
      'PATCH',
      '/reportes/1',
      expect.objectContaining({ torre_unidad: 'Torre D' }),
    );
    expect(resultado).toEqual({ ok: true, data: { ...conTorre, torre_unidad: 'Torre D' } });
  });

  test('listar devuelve la torre/unidad tal como la manda la API', async () => {
    const { service } = servicioCon([conTorre, sinTorre]);

    const resultado = await service.listar();

    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.data.map(reporte => reporte.torre_unidad)).toEqual(['Torre A', null]);
    }
  });
});
