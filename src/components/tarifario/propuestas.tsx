'use client';
import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';

import { AppPage, Badge, Card, EmptyState, button, input } from '@/components/ui';
import { ESTADOS, nombreEstado, nombrePerfil, unidad } from '@/lib/tarifario/config';
import { activos, dinero, fechaHora } from '@/lib/tarifario/motor';
import { comando, enviar, nuevoIdOperacion } from '@/lib/tarifario/tienda';
import type { CambiosPropuesta, EstadoServicio, Propuesta, Servicio } from '@/lib/tarifario/tipos';

import { Mensaje, actorActual, leerNumero, useEstado, usePerfilActual } from './comun';

const valor = (k: keyof CambiosPropuesta, v: unknown) =>
  k === 'precio' ? dinero(v as number) : k === 'estado' ? nombreEstado(v as EstadoServicio) : String(v);
const nombres: Record<keyof CambiosPropuesta, string> = { precio: 'Precio', minimo: 'Mínimo', estado: 'Estado', descripcion: 'Descripción' };

export function Propuestas() {
  const estado = useEstado();
  const perfil = usePerfilActual();
  const [mensaje, setMensajeBase] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const setMensaje = (m: { tipo: 'ok' | 'error'; texto: string } | null) => {
    setMensajeBase(m);
    if (m) window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const [vista, setVista] = useState<'pendiente' | 'decididas'>('pendiente');
  const lista = estado.propuestas
    .filter((p) => (vista === 'pendiente' ? p.estado === 'pendiente' : p.estado !== 'pendiente'))
    .slice()
    .reverse();

  return (
    <AppPage description="Cambios propuestos por Operación que decide un Revisor, y cierres con precios congelados." title="Propuestas y cierres">
      {mensaje && <Mensaje tipo={mensaje.tipo}>{mensaje.texto}</Mensaje>}
      {perfil !== 'auditor' && <NuevaPropuesta onResultado={setMensaje} />}

      <Card
        action={
          <div className="flex gap-1 rounded-panel bg-zinc-100 p-1 text-sm" role="tablist">
            {(['pendiente', 'decididas'] as const).map((v) => (
              <button
                aria-selected={vista === v}
                className={`rounded-md px-3 py-1 font-medium ${vista === v ? 'bg-white shadow-sm' : 'text-zinc-600'}`}
                key={v}
                onClick={() => setVista(v)}
                role="tab"
                type="button"
              >
                {v === 'pendiente' ? 'Pendientes' : 'Decididas'}
              </button>
            ))}
          </div>
        }
        title="Propuestas"
      >
        {lista.length === 0 ? (
          <EmptyState text="Cuando alguien proponga un cambio, aparece acá." title={vista === 'pendiente' ? 'No hay propuestas pendientes' : 'Todavía no se decidió ninguna'} />
        ) : (
          <ul className="grid gap-4">
            {lista.map((p) => (
              <FichaPropuesta key={p.id} onResultado={setMensaje} p={p} />
            ))}
          </ul>
        )}
      </Card>

      <Cierres onResultado={setMensaje} />
    </AppPage>
  );
}

function FichaPropuesta({ p, onResultado }: { p: Propuesta; onResultado: (m: { tipo: 'ok' | 'error'; texto: string }) => void }) {
  const estado = useEstado();
  const perfil = usePerfilActual();
  const s = estado.servicios.find((x) => x.id === p.servicioId);
  const [motivo, setMotivo] = useState('');
  const [opId] = useState(nuevoIdOperacion);
  const propia = p.creadoPor.id === actorActual(perfil).id;

  function decidir(decision: 'aprobar' | 'rechazar') {
    const r = enviar(comando(opId, 'DECIDIR_PROPUESTA', p.id, null, { decision, motivo: motivo.trim() }));
    onResultado(r.ok ? { tipo: 'ok', texto: r.resultado.mensaje } : { tipo: 'error', texto: r.mensaje });
  }

  return (
    <li className="rounded-panel border border-zinc-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">{s?.nombre ?? p.servicioId}</p>
          <p className="text-sm text-zinc-700">
            {p.id} · sobre la versión {p.versionPartida} · {fechaHora(p.creadoEn)}
          </p>
        </div>
        <Badge tone={p.estado === 'pendiente' ? 'amber' : p.estado === 'aprobada' ? 'green' : 'gray'}>
          {p.estado === 'pendiente' ? 'Pendiente' : p.estado === 'aprobada' ? 'Aprobada' : 'Rechazada'}
        </Badge>
      </div>
      <ul className="mt-3 grid gap-1 text-sm">
        {(Object.keys(p.cambios) as (keyof CambiosPropuesta)[]).map((k) => (
          <li key={k}>
            <span className="text-zinc-700">{nombres[k]}:</span>{' '}
            {s && <span className="line-through">{valor(k, s[k])}</span>} → <strong>{valor(k, p.cambios[k])}</strong>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm">
        <span className="text-zinc-700">Motivo:</span> {p.motivo}
      </p>
      <p className="mt-1 text-sm text-zinc-700">
        Creó {p.creadoPor.nombre} ({nombrePerfil(p.creadoPor.perfil)})
        {p.decididoPor && ` · decidió ${p.decididoPor.nombre} el ${fechaHora(p.decididoEn!)}`}
        {p.eventoAjusteId && ` · ajuste ${p.eventoAjusteId}`}
      </p>
      {p.motivoDecision && <p className="mt-1 text-sm">Decisión: {p.motivoDecision}</p>}
      {p.estado === 'pendiente' && perfil === 'revisor' && (
        <div className="mt-4 grid gap-3">
          {propia ? (
            <p className="text-sm text-amber-800">La creaste vos: tiene que decidirla otra persona.</p>
          ) : (
            <>
              <label className="text-sm font-medium">
                Comentario de la decisión <span className="font-normal text-zinc-700">(obligatorio para rechazar)</span>
                <input className={input} onChange={(e) => setMotivo(e.target.value)} value={motivo} />
              </label>
              <div className="flex flex-wrap gap-2">
                <button className={button.primary} onClick={() => decidir('aprobar')} type="button">
                  Aprobar y aplicar
                </button>
                <button className={button.secondary} onClick={() => decidir('rechazar')} type="button">
                  Rechazar
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </li>
  );
}

function NuevaPropuesta({ onResultado }: { onResultado: (m: { tipo: 'ok' | 'error'; texto: string } | null) => void }) {
  const estado = useEstado();
  const vivos = activos(estado.servicios);
  const [servicioId, setServicioId] = useState('');
  const [precio, setPrecio] = useState('');
  const [minimo, setMinimo] = useState('');
  const [nuevoEstado, setNuevoEstado] = useState<EstadoServicio | ''>('');
  const [motivo, setMotivo] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [opId, setOpId] = useState(nuevoIdOperacion);
  const s: Servicio | undefined = vivos.find((x) => x.id === servicioId);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('servicio');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lee el servicio elegido en la lista
    if (id) setServicioId(id);
  }, []);

  function enviarPropuesta(ev: FormEvent) {
    ev.preventDefault();
    if (!s) return setErrores({ servicio: 'Elegí un servicio.' });
    const cambios: Record<string, unknown> = {};
    if (precio.trim()) cambios.precio = leerNumero(precio);
    if (minimo.trim()) cambios.minimo = Number(minimo);
    if (nuevoEstado) cambios.estado = nuevoEstado;
    const r = enviar(comando(opId, 'CREAR_PROPUESTA', s.id, s.version, { cambios, motivo }));
    if (!r.ok) {
      setErrores(r.errores ?? {});
      onResultado({ tipo: 'error', texto: r.mensaje });
      return;
    }
    setErrores({});
    setPrecio('');
    setMinimo('');
    setNuevoEstado('');
    setMotivo('');
    setOpId(nuevoIdOperacion());
    onResultado({ tipo: 'ok', texto: r.resultado.mensaje });
  }

  const err = (k: string) => errores[k] && <p className="mt-1 text-sm text-red-700">{errores[k]}</p>;
  return (
    <Card title="Proponer un cambio">
      <form className="grid gap-4" noValidate onSubmit={enviarPropuesta}>
        <label className="text-sm font-medium">
          Servicio
          <select className={input} onChange={(e) => setServicioId(e.target.value)} value={servicioId}>
            <option value="">Elegí uno</option>
            {vivos.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nombre}
              </option>
            ))}
          </select>
          {err('servicio')}
        </label>
        {s && (
          <p className="text-sm text-zinc-600">
            Hoy: {dinero(s.precio)} por {unidad(s.unidad).singular}, mínimo {s.minimo}, {nombreEstado(s.estado)} (versión {s.version}). Dejá
            vacío lo que no cambia.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="text-sm font-medium">
            Nuevo precio ($)
            <input className={input} inputMode="decimal" onChange={(e) => setPrecio(e.target.value)} value={precio} />
            {err('precio')}
          </label>
          <label className="text-sm font-medium">
            Nuevo mínimo
            <input className={input} inputMode="numeric" max={24} min={1} onChange={(e) => setMinimo(e.target.value)} type="number" value={minimo} />
            {err('minimo')}
          </label>
          <label className="text-sm font-medium">
            Nuevo estado
            <select className={input} onChange={(e) => setNuevoEstado(e.target.value as EstadoServicio | '')} value={nuevoEstado}>
              <option value="">Sin cambio</option>
              {ESTADOS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="text-sm font-medium">
          Motivo
          <input className={input} maxLength={200} onChange={(e) => setMotivo(e.target.value)} value={motivo} />
          {err('motivo')}
        </label>
        <div>
          <button className={button.primary} type="submit">
            Enviar propuesta
          </button>
          <p className="mt-2 text-xs text-zinc-700">La propuesta no cambia el catálogo hasta que un Revisor la apruebe.</p>
        </div>
      </form>
    </Card>
  );
}

function Cierres({ onResultado }: { onResultado: (m: { tipo: 'ok' | 'error'; texto: string }) => void }) {
  const estado = useEstado();
  const perfil = usePerfilActual();
  const [nombre, setNombre] = useState('');
  const [opId, setOpId] = useState(nuevoIdOperacion);

  function cerrar(ev: FormEvent) {
    ev.preventDefault();
    const r = enviar(comando(opId, 'CREAR_CIERRE', 'catalogo', null, { nombre }));
    if (!r.ok) return onResultado({ tipo: 'error', texto: r.mensaje });
    setNombre('');
    setOpId(nuevoIdOperacion());
    onResultado({ tipo: 'ok', texto: r.resultado.mensaje });
  }

  return (
    <Card title="Cierres de tarifario">
      <p className="text-sm text-zinc-600">Cada cierre congela los precios publicados de ese momento. Cambios posteriores no los tocan.</p>
      {perfil === 'revisor' && (
        <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={cerrar}>
          <label className="min-w-0 flex-1 text-sm font-medium">
            Nombre del cierre
            <input className={input} onChange={(e) => setNombre(e.target.value)} placeholder="Tarifario diciembre 2026" value={nombre} />
          </label>
          <button className={button.primary} type="submit">
            Hacer cierre
          </button>
        </form>
      )}
      <ul className="mt-4 grid gap-3">
        {estado.cierres
          .slice()
          .reverse()
          .map((c) => (
            <li className="rounded-panel border border-zinc-200" key={c.id}>
              <details>
                <summary className="cursor-pointer p-4">
                  <span className="font-medium">{c.nombre}</span>
                  <span className="block text-sm text-zinc-700">
                    {c.id} · {fechaHora(c.instante)} · {c.lineas.length} servicios · {c.creadoPor.nombre}
                  </span>
                </summary>
                <ul className="divide-y divide-zinc-100 border-t border-zinc-100 px-4 text-sm">
                  {c.lineas.map((l) => (
                    <li className="flex justify-between gap-3 py-2" key={l.servicioId}>
                      <span>{l.nombre}</span>
                      <span className="shrink-0 tabular-nums">
                        {dinero(l.precio)} / {unidad(l.unidad).singular}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
      </ul>
    </Card>
  );
}
