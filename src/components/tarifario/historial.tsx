'use client';
import { useState } from 'react';

import { AppPage, Card, EmptyState, button, input } from '@/components/ui';
import { nombrePerfil } from '@/lib/tarifario/config';
import { csvEventos, fechaHora, filtrarEventos } from '@/lib/tarifario/motor';
import type { TipoEvento } from '@/lib/tarifario/tipos';

import { descargar, useEstado } from './comun';

const TIPOS: Record<TipoEvento, string> = {
  alta: 'Alta',
  edicion: 'Edición',
  cambio_estado: 'Cambio de estado',
  duplicado: 'Duplicado',
  archivo: 'Archivo',
  propuesta_creada: 'Propuesta creada',
  propuesta_aprobada: 'Propuesta aprobada',
  propuesta_rechazada: 'Propuesta rechazada',
  correccion: 'Corrección',
  cierre: 'Cierre',
};
const POR_PAGINA = 30;

export function Historial() {
  const estado = useEstado();
  const [entidadId, setEntidadId] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [ver, setVer] = useState(POR_PAGINA);
  const lista = filtrarEventos(estado.eventos, { entidadId, desde, hasta }).slice().reverse();

  return (
    <AppPage description="Cada acción confirmada, con su comando de origen. No se puede borrar." title="Historial de movimientos">
      <Card>
        <div className="grid gap-3 sm:grid-cols-[1fr_170px_170px_auto] sm:items-end">
          <label className="text-sm font-medium">
            Registro
            <select className={input} onChange={(e) => { setEntidadId(e.target.value); setVer(POR_PAGINA); }} value={entidadId}>
              <option value="">Todos</option>
              <optgroup label="Servicios">
                {estado.servicios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} · {s.nombre}{s.archivado ? ' (archivado)' : ''}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Propuestas">
                {estado.propuestas.map((p) => (
                  <option key={p.id} value={p.id}>{p.id}</option>
                ))}
              </optgroup>
              <optgroup label="Cierres">
                {estado.cierres.map((c) => (
                  <option key={c.id} value={c.id}>{c.id} · {c.nombre}</option>
                ))}
              </optgroup>
            </select>
          </label>
          <label className="text-sm font-medium">
            Desde
            <input className={input} onChange={(e) => setDesde(e.target.value)} type="date" value={desde} />
          </label>
          <label className="text-sm font-medium">
            Hasta
            <input className={input} onChange={(e) => setHasta(e.target.value)} type="date" value={hasta} />
          </label>
          <button className={button.secondary} onClick={() => descargar(csvEventos(lista), 'historial-filtrado.csv', 'text/csv;charset=utf-8')} type="button">
            Exportar CSV ({lista.length})
          </button>
        </div>
        <p className="mt-2 text-xs text-zinc-700">Fechas en hora de Ciudad de México; los dos límites se incluyen.</p>
      </Card>

      <Card>
        {lista.length === 0 ? (
          <EmptyState text="Cambiá el registro o el período." title="Sin movimientos en este filtro" />
        ) : (
          <ol className="grid gap-3">
            {lista.slice(0, ver).map((e) => (
              <li className="rounded-panel border border-zinc-200 p-4 text-sm" key={e.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium">
                    {TIPOS[e.tipo]} · {e.entidadId}
                  </p>
                  <p className="text-zinc-700">{fechaHora(e.instante)}</p>
                </div>
                <p className="mt-1">{e.efecto}</p>
                {e.motivo && <p className="mt-1 text-zinc-600">Motivo: {e.motivo}</p>}
                <p className="mt-2 text-xs text-zinc-700">
                  Evento {e.id} · comando {e.comandoId} · {e.actor.nombre} ({nombrePerfil(e.actor.perfil)})
                  {e.versionNueva !== null && ` · versión ${e.versionAnterior ?? '—'} → ${e.versionNueva}`}
                  {e.propuestaId && ` · propuesta ${e.propuestaId}`}
                </p>
              </li>
            ))}
          </ol>
        )}
        {lista.length > ver && (
          <button className={`${button.secondary} mt-4`} onClick={() => setVer(ver + POR_PAGINA)} type="button">
            Ver más ({lista.length - ver} restantes)
          </button>
        )}
      </Card>
    </AppPage>
  );
}
