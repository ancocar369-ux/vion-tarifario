'use client';
import Link from 'next/link';
import { useState } from 'react';

import { AppPage, Card, EmptyState, button, input } from '@/components/ui';
import { CATEGORIAS, ESTADOS, unidad } from '@/lib/tarifario/config';
import { csvServicios, dinero, filtrarServicios } from '@/lib/tarifario/motor';
import { comando, enviar, nuevoIdOperacion } from '@/lib/tarifario/tienda';
import type { Categoria, EstadoServicio, Servicio } from '@/lib/tarifario/tipos';

import { Dialogo, InsigniaEstado, Mensaje, descargar, flash, useEstado, usePerfilActual } from './comun';

export function ListaServicios() {
  const estado = useEstado();
  const perfil = usePerfilActual();
  const [texto, setTexto] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<EstadoServicio | ''>('');
  const [categoria, setCategoria] = useState<Categoria | ''>('');
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(() => {
    const m = flash.mensaje;
    flash.mensaje = '';
    return m ? { tipo: 'ok', texto: m } : null;
  });
  const [archivar, setArchivar] = useState<{ s: Servicio; opId: string; motivo: string } | null>(null);

  const lista = filtrarServicios(estado.servicios, { texto, estado: filtroEstado, categoria });
  const opera = perfil === 'operacion';

  function duplicar(s: Servicio) {
    const r = enviar(comando(nuevoIdOperacion(), 'DUPLICAR_SERVICIO', s.id, null, {}));
    setMensaje(r.ok ? { tipo: 'ok', texto: r.resultado.mensaje } : { tipo: 'error', texto: r.mensaje });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function confirmarArchivo() {
    if (!archivar) return;
    const r = enviar(comando(archivar.opId, 'ARCHIVAR_SERVICIO', archivar.s.id, archivar.s.version, { motivo: archivar.motivo.trim() }));
    if (!r.ok) {
      // el diálogo queda abierto con lo escrito y el mismo id de operación
      setMensaje({ tipo: 'error', texto: r.mensaje });
      return;
    }
    setArchivar(null);
    setMensaje({ tipo: 'ok', texto: r.resultado.mensaje });
  }

  const acciones = (s: Servicio) => (
    <div className="flex flex-wrap gap-2">
      <Link aria-label={`${opera ? 'Editar' : 'Ver'} ${s.nombre}`} className={`${button.secondary} px-3 py-1.5`} href={`/servicios/${s.id}`}>
        {opera ? 'Editar' : 'Ver'}
      </Link>
      {opera && (
        <>
          <button className={`${button.secondary} px-3 py-1.5`} aria-label={`Duplicar ${s.nombre}`} onClick={() => duplicar(s)} type="button">
            Duplicar
          </button>
          <button
            aria-label={`Archivar ${s.nombre}`}
            className={`${button.secondary} px-3 py-1.5 text-red-700`}
            onClick={() => {
              setMensaje(null);
              setArchivar({ s, opId: nuevoIdOperacion(), motivo: '' });
            }}
            type="button"
          >
            Archivar
          </button>
        </>
      )}
      {perfil === 'revisor' && (
        <Link className={`${button.secondary} px-3 py-1.5`} href={`/propuestas?servicio=${s.id}`}>
          Proponer cambio
        </Link>
      )}
    </div>
  );

  return (
    <AppPage
      action={
        opera ? (
          <Link className={button.primary} href="/servicios/nuevo">
            Nuevo servicio
          </Link>
        ) : null
      }
      description="Precios base vigentes, unidad de cobro y estado de cada servicio."
      title="Servicios"
    >
      {mensaje && <Mensaje tipo={mensaje.tipo}>{mensaje.texto}</Mensaje>}
      <Card>
        <div className="grid gap-3 sm:grid-cols-[1fr_180px_220px_auto] sm:items-end">
          <label className="text-sm font-medium">
            Buscar
            <input className={input} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre o descripción" value={texto} />
          </label>
          <label className="text-sm font-medium">
            Estado
            <select className={input} onChange={(e) => setFiltroEstado(e.target.value as EstadoServicio | '')} value={filtroEstado}>
              <option value="">Todos</option>
              {ESTADOS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nombre}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Categoría
            <select className={input} onChange={(e) => setCategoria(e.target.value as Categoria | '')} value={categoria}>
              <option value="">Todas</option>
              {CATEGORIAS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <button
            className={button.secondary}
            onClick={() => descargar(csvServicios(lista), 'servicios-filtrados.csv', 'text/csv;charset=utf-8')}
            type="button"
          >
            Exportar CSV ({lista.length})
          </button>
        </div>
      </Card>

      <Card>
        {lista.length === 0 ? (
          <EmptyState
            action={opera ? <Link className={button.primary} href="/servicios/nuevo">Nuevo servicio</Link> : undefined}
            text="Probá con otro filtro o cargá un servicio nuevo."
            title="No hay servicios para mostrar"
          />
        ) : (
          <>
            <ul className="grid gap-3 md:hidden">
              {lista.map((s) => (
                <li className="rounded-panel border border-zinc-200 p-4" key={s.id}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium">{s.nombre}</p>
                    <InsigniaEstado estado={s.estado} />
                  </div>
                  <p className="mt-1 text-sm text-zinc-700">
                    {s.categoria} · mínimo {s.minimo}
                  </p>
                  <p className="mt-2 font-display text-2xl font-semibold tabular-nums">
                    {dinero(s.precio)} <span className="text-base font-normal text-zinc-700">por {unidad(s.unidad).singular}</span>
                  </p>
                  <div className="mt-3">{acciones(s)}</div>
                </li>
              ))}
            </ul>
            <table className="hidden w-full text-left text-sm md:table">
              <thead className="text-zinc-700">
                <tr>
                  <th className="py-2 pr-3 font-medium">Servicio</th>
                  <th className="py-2 pr-3 text-right font-medium">Precio base</th>
                  <th className="py-2 pr-3 font-medium">Mínimo</th>
                  <th className="py-2 pr-3 font-medium">Estado</th>
                  <th className="py-2 font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {lista.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 pr-3">
                      <p className="font-medium">{s.nombre}</p>
                      <p className="text-zinc-700">
                        {s.id} · {s.categoria}
                      </p>
                    </td>
                    <td className="py-3 pr-3 text-right tabular-nums">
                      <span className="text-lg font-semibold">{dinero(s.precio)}</span>
                      <span className="block text-zinc-700">por {unidad(s.unidad).singular}</span>
                    </td>
                    <td className="py-3 pr-3 tabular-nums">{s.minimo}</td>
                    <td className="py-3 pr-3">
                      <InsigniaEstado estado={s.estado} />
                    </td>
                    <td className="py-3">{acciones(s)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Card>

      <Dialogo abierto={!!archivar} onCerrar={() => setArchivar(null)} titulo="¿Archivar este servicio?">
        {archivar && (
          <div className="grid gap-4">
            <p className="text-sm text-zinc-600">
              «{archivar.s.nombre}» sale de la lista y de los contadores del panel. Su historial se conserva.
            </p>
            <label className="text-sm font-medium">
              Motivo <span className="font-normal text-zinc-700">(opcional)</span>
              <input className={input} onChange={(e) => setArchivar({ ...archivar, motivo: e.target.value })} value={archivar.motivo} />
            </label>
            {mensaje?.tipo === 'error' && <Mensaje tipo="error">{mensaje.texto}</Mensaje>}
            <div className="flex justify-end gap-2">
              <button className={button.secondary} onClick={() => setArchivar(null)} type="button">
                Cancelar
              </button>
              <button className={`${button.primary}`} onClick={confirmarArchivo} type="button">
                Archivar
              </button>
            </div>
          </div>
        )}
      </Dialogo>
    </AppPage>
  );
}
