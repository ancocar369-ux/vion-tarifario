'use client';
import { useState } from 'react';

import { AppPage, Badge, Card, button, input } from '@/components/ui';
import { prepararRestauracion } from '@/lib/tarifario/almacen';
import { CATEGORIAS, ESTADOS, unidad } from '@/lib/tarifario/config';
import { calcularPorBases, conciliar, csvServicios, dinero, filtrarServicios } from '@/lib/tarifario/motor';
import { correrPruebas, type ResultadoPrueba } from '@/lib/tarifario/pruebas';
import { reiniciarConSemilla, restaurarCopia, simulacion } from '@/lib/tarifario/tienda';
import type { Categoria, EstadoApp, EstadoServicio } from '@/lib/tarifario/tipos';

import { Dialogo, Mensaje, descargar, useEstado, usePerfilActual } from './comun';

const FIXTURE = [
  { unidad: 'jornada' as const, cantidad: 2, precio: 1000 },
  { unidad: 'hora' as const, cantidad: 3, precio: 100 },
];

export function Control() {
  const estado = useEstado();
  const perfil = usePerfilActual();
  const puedeCambiar = perfil !== 'auditor';
  const c = conciliar(estado);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  // exportación con filtro
  const [fEstado, setFEstado] = useState<EstadoServicio | ''>('');
  const [fCategoria, setFCategoria] = useState<Categoria | ''>('');
  const [fArchivados, setFArchivados] = useState(false);
  const filtrados = filtrarServicios(estado.servicios, { estado: fEstado, categoria: fCategoria, incluirArchivados: fArchivados });
  const csv = csvServicios(filtrados);
  const filasCsv = csv.split('\n').length - 1;

  // restauración
  const [copia, setCopia] = useState<{ estado: EstadoApp; migrada: boolean } | null>(null);
  const [erroresCopia, setErroresCopia] = useState<string[]>([]);
  const [reiniciar, setReiniciar] = useState(false);
  const [fallar, setFallar] = useState(simulacion.fallarProximoGuardado);
  const [pruebas, setPruebas] = useState<ResultadoPrueba[] | null>(null);
  const fixture = calcularPorBases(FIXTURE);

  return (
    <AppPage description="Conciliación de contadores contra sus registros, exportaciones y copias de seguridad." title="Control y exportación">
      {mensaje && <Mensaje tipo={mensaje.tipo}>{mensaje.texto}</Mensaje>}

      <Card action={<Badge tone={c.cuadra ? 'green' : 'red'}>{c.cuadra ? 'Cuadra' : 'Hay diferencias'}</Badge>} title="Conciliación">
        <p className="text-sm text-zinc-600">
          «Ficha» sale de los servicios guardados; «Desde eventos» se reconstruye solo con el historial. Revisión actual: {estado.revision}.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-zinc-700">
              <tr>
                <th className="py-2 pr-3 font-medium">Control</th>
                <th className="py-2 pr-3 text-right font-medium">Ficha</th>
                <th className="py-2 pr-3 text-right font-medium">Desde eventos</th>
                <th className="py-2 font-medium"><span className="sr-only">Resultado</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {c.filas.map((f) => (
                <tr key={f.control}>
                  <td className="py-2 pr-3">{f.control}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{f.registrado}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{f.calculado}</td>
                  <td className="py-2">{f.ok ? '✓' : <span className="font-semibold text-red-700">Difiere</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3 className="mt-5 font-medium">Detalle de diferencias</h3>
        {c.diferencias.length ? (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-800">
            {c.diferencias.map((d) => <li key={d}>{d}</li>)}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-zinc-600">Ninguna: ficha, eventos y comandos coinciden.</p>
        )}
      </Card>

      <Card title="Exportar CSV del filtro">
        <div className="grid gap-3 sm:grid-cols-[180px_220px_auto_auto] sm:items-end">
          <label className="text-sm font-medium">
            Estado
            <select className={input} onChange={(e) => setFEstado(e.target.value as EstadoServicio | '')} value={fEstado}>
              <option value="">Todos</option>
              {ESTADOS.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">
            Categoría
            <select className={input} onChange={(e) => setFCategoria(e.target.value as Categoria | '')} value={fCategoria}>
              <option value="">Todas</option>
              {CATEGORIAS.map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 py-2 text-sm">
            <input checked={fArchivados} onChange={(e) => setFArchivados(e.target.checked)} type="checkbox" /> Incluir archivados
          </label>
          <button className={button.primary} onClick={() => descargar(csv, 'tarifario.csv', 'text/csv;charset=utf-8')} type="button">
            Descargar CSV
          </button>
        </div>
        <p className="mt-3 text-sm">
          Filas en el CSV: <strong>{filasCsv}</strong> · servicios que cumplen el filtro: <strong>{filtrados.length}</strong>{' '}
          {filasCsv === filtrados.length ? '✓ coinciden' : '— no coinciden'}
          {' · '}publicados en el filtro: <strong>{filtrados.filter((s) => s.estado === 'publicado' && !s.archivado).length}</strong>
        </p>
      </Card>

      <Card title="Caso «Tarifario de rodaje con horas y jornadas»">
        <p className="text-sm text-zinc-600">Fixture aislada con datos de prueba: cada unidad es su propia base de cálculo.</p>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-zinc-700">
            <tr>
              <th className="py-2 pr-3 font-medium">Base</th>
              <th className="py-2 pr-3 text-right font-medium">Cantidad</th>
              <th className="py-2 text-right font-medium">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {fixture.bases.map((b) => (
              <tr key={b.unidad}>
                <td className="py-2 pr-3">Por {unidad(b.unidad).singular}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{b.cantidad} {unidad(b.unidad).plural}</td>
                <td className="py-2 text-right tabular-nums">{dinero(b.subtotal)}</td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className="py-2 pr-3">Total ({fixture.bases.length} bases)</td>
              <td />
              <td className="py-2 text-right text-lg tabular-nums">{dinero(fixture.total)}</td>
            </tr>
          </tbody>
        </table>
      </Card>

      <Card title="Copia de seguridad (JSON)">
        <div className="flex flex-wrap gap-3">
          <button
            className={button.primary}
            onClick={() => descargar(JSON.stringify(estado, null, 2), `tarifario-v${estado.schemaVersion}-rev${estado.revision}.json`, 'application/json')}
            type="button"
          >
            Descargar copia
          </button>
          {puedeCambiar && (
            <label className={`${button.secondary} cursor-pointer`}>
              Validar una copia para restaurar
              <input
                accept="application/json,.json"
                className="sr-only"
                onChange={async (ev) => {
                  const f = ev.target.files?.[0];
                  ev.target.value = '';
                  if (!f) return;
                  const v = prepararRestauracion(await f.text(), new Date().toISOString());
                  setMensaje(null);
                  if (v.ok) {
                    setCopia({ estado: v.estado, migrada: v.migrada });
                    setErroresCopia([]);
                  } else {
                    setCopia(null);
                    setErroresCopia(v.errores);
                  }
                }}
                type="file"
              />
            </label>
          )}
        </div>
        {erroresCopia.length > 0 && (
          <div className="mt-4">
            <Mensaje tipo="error">
              Copia rechazada completa, no se restauró nada:
              <ul className="mt-1 list-disc pl-5">
                {erroresCopia.slice(0, 8).map((e) => <li key={e}>{e}</li>)}
              </ul>
            </Mensaje>
          </div>
        )}
        {copia && (
          <div className="mt-4 grid gap-3">
            <Mensaje tipo="info">
              Copia válida{copia.migrada ? ' (formato v1, se migra a v2)' : ''}: {copia.estado.servicios.length} servicios,{' '}
              {copia.estado.eventos.length} eventos, {copia.estado.comandos.length} comandos, revisión {copia.estado.revision}. Restaurarla reemplaza
              los datos de este navegador.
            </Mensaje>
            <div className="flex gap-2">
              <button
                className={button.primary}
                onClick={() => {
                  const r = restaurarCopia(copia.estado);
                  setMensaje(r.ok ? { tipo: 'ok', texto: 'Restauraste la copia.' } : { tipo: 'error', texto: r.mensaje });
                  if (r.ok) setCopia(null);
                }}
                type="button"
              >
                Confirmar restauración
              </button>
              <button className={button.secondary} onClick={() => setCopia(null)} type="button">
                Cancelar
              </button>
            </div>
          </div>
        )}
      </Card>

      <Card title="Pruebas del motor">
        <p className="text-sm text-zinc-600">Corren sobre datos aislados con reloj fijo; no tocan tu tarifario.</p>
        <button className={`${button.secondary} mt-3`} onClick={() => setPruebas(correrPruebas())} type="button">
          Correr pruebas
        </button>
        {pruebas && (
          <ul className="mt-4 grid gap-2 text-sm">
            <li className="font-medium">
              {pruebas.filter((p) => p.ok).length} de {pruebas.length} pasan
            </li>
            {pruebas.map((p) => (
              <li className="flex gap-2" key={p.nombre}>
                <span className={p.ok ? 'text-emerald-700' : 'text-red-700'}>{p.ok ? '✓' : '✗'}</span>
                <span>
                  {p.nombre}
                  {!p.ok && <span className="block text-red-700">{p.detalle}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Comandos registrados">
        <ul className="grid gap-2 text-sm">
          {estado.comandos.slice(-20).reverse().map((cmd) => (
            <li className="flex flex-wrap justify-between gap-2 border-b border-zinc-100 pb-2" key={cmd.id}>
              <span>
                <strong>{cmd.id}</strong> · {cmd.tipo} · {cmd.entidad}
                {cmd.motivoRechazo && <span className="block text-zinc-700">{cmd.motivoRechazo}</span>}
              </span>
              <Badge tone={cmd.estado === 'aplicado' ? 'green' : 'red'}>
                {cmd.estado === 'aplicado' ? `Aplicado · rev. ${cmd.revisionResultante}` : 'Rechazado'}
              </Badge>
            </li>
          ))}
        </ul>
      </Card>

      {puedeCambiar && (
        <Card title="Pruebas de recuperación">
          <label className="flex items-start gap-2 text-sm">
            <input
              checked={fallar}
              className="mt-1"
              onChange={(e) => {
                simulacion.fallarProximoGuardado = e.target.checked;
                setFallar(e.target.checked);
              }}
              type="checkbox"
            />
            Hacer fallar el próximo guardado (una vez). Sirve para comprobar que el formulario conserva lo escrito.
          </label>
          <button className={`${button.secondary} mt-4`} onClick={() => setReiniciar(true)} type="button">
            Volver a los datos de ejemplo
          </button>
        </Card>
      )}

      <Dialogo abierto={reiniciar} onCerrar={() => setReiniciar(false)} titulo="¿Volver a los datos de ejemplo?">
        <p className="text-sm text-zinc-600">
          Se reemplaza todo lo de este navegador ({estado.servicios.length} servicios con su historial). Descargá una copia antes si la querés guardar.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button className={button.secondary} onClick={() => setReiniciar(false)} type="button">Cancelar</button>
          <button
            className={button.primary}
            onClick={() => {
              const r = reiniciarConSemilla();
              setMensaje(r.ok ? { tipo: 'ok', texto: 'Volviste a los datos de ejemplo.' } : { tipo: 'error', texto: r.mensaje });
              setReiniciar(false);
            }}
            type="button"
          >
            Reemplazar
          </button>
        </div>
      </Dialogo>
    </AppPage>
  );
}
