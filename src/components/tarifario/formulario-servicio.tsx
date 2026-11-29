'use client';
import type { FormEvent } from "react";
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Card, button, input } from '@/components/ui';
import { CATEGORIAS, ESTADOS, UNIDADES, unidad as datosUnidad } from '@/lib/tarifario/config';
import { dinero, simular } from '@/lib/tarifario/motor';
import { comando, enviar, nuevoIdOperacion } from '@/lib/tarifario/tienda';
import type { Categoria, EstadoServicio, Servicio, Unidad } from '@/lib/tarifario/tipos';

import { Mensaje, flash, leerNumero, useEstado, usePerfilActual } from './comun';

interface Borrador {
  nombre: string;
  categoria: Categoria | '';
  descripcion: string;
  unidad: Unidad;
  precio: string;
  minimo: string;
  estado: EstadoServicio;
  motivo: string;
}

const desde = (s?: Servicio): Borrador => ({
  nombre: s?.nombre ?? '',
  categoria: s?.categoria ?? '',
  descripcion: s?.descripcion ?? '',
  unidad: s?.unidad ?? 'evento',
  precio: s ? String(s.precio) : '',
  minimo: s ? String(s.minimo) : '1',
  estado: s?.estado ?? 'borrador',
  motivo: '',
});

const etiqueta = 'block text-sm font-medium';
const errorTxt = 'mt-1 text-sm text-red-700';

export function FormularioServicio({ servicioId }: { servicioId?: string }) {
  const estado = useEstado();
  const perfil = usePerfilActual();
  const router = useRouter();
  const actual = servicioId ? estado.servicios.find((s) => s.id === servicioId) : undefined;

  const [b, setB] = useState<Borrador>(() => desde(actual));
  // versión que la persona tiene en pantalla: es la "revisión esperada" del comando
  const [version, setVersion] = useState(actual?.version ?? null);
  const [opId] = useState(nuevoIdOperacion);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [conflicto, setConflicto] = useState(false);
  const [cantidad, setCantidad] = useState(actual ? String(actual.minimo) : '1');

  if (servicioId && !actual)
    return (
      <Card>
        <p>Ese servicio no existe.</p>
        <Link className={`${button.secondary} mt-4`} href="/servicios">
          Volver a servicios
        </Link>
      </Card>
    );

  const puedeEditar = perfil === 'operacion' && !actual?.archivado;
  const cambio = (k: keyof Borrador) => (ev: { target: { value: string } }) => setB({ ...b, [k]: ev.target.value });
  const precio = leerNumero(b.precio);
  const minimo = Number(b.minimo);
  const simulable = precio > 0 && Number.isInteger(minimo) && minimo >= 1 && minimo <= 24;
  const sim = simulable ? simular({ precio, minimo, unidad: b.unidad }, Number(cantidad)) : null;
  const u = datosUnidad(b.unidad);
  const cambioAfuera = actual && version !== null && actual.version !== version;

  function guardar(ev: FormEvent) {
    ev.preventDefault();
    setMensaje(null);
    const datos = {
      nombre: b.nombre,
      categoria: b.categoria,
      descripcion: b.descripcion,
      unidad: b.unidad,
      precio,
      minimo: b.minimo.trim() === '' ? Number.NaN : Number(b.minimo),
      estado: b.estado,
      ...(actual && b.motivo.trim() ? { motivo: b.motivo.trim() } : {}),
    };
    const r = enviar(
      actual
        ? comando(opId, 'EDITAR_SERVICIO', actual.id, version, datos)
        : comando(opId, 'CREAR_SERVICIO', 'catalogo', null, datos),
    );
    if (!r.ok) {
      // se conserva todo lo escrito y el mismo id de operación para reintentar
      setErrores(r.errores ?? {});
      setConflicto(r.codigo === 'CONFLICTO');
      setMensaje({ tipo: 'error', texto: r.mensaje });
      return;
    }
    setErrores({});
    flash.mensaje = r.resultado.mensaje;
    router.push('/servicios');
  }

  function cargarActuales() {
    if (!actual) return;
    setB({ ...desde(actual), motivo: b.motivo });
    setVersion(actual.version);
    setConflicto(false);
    setMensaje({ tipo: 'ok', texto: 'Cargaste los datos vigentes. Revisalos y volvé a guardar.' });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card title={actual ? `${actual.id} · versión ${version}` : 'Datos del servicio'}>
        <form className="grid gap-5" noValidate onSubmit={guardar}>
          {!puedeEditar && (
            <Mensaje tipo="info">
              {actual?.archivado
                ? 'Este servicio está archivado: solo se puede consultar.'
                : 'Con tu perfil solo podés consultar. Para cambios, usá Operación o hacé una propuesta.'}
            </Mensaje>
          )}
          {(cambioAfuera || conflicto) && (
            <Mensaje tipo="error">
              Este servicio cambió desde que lo abriste (ahora está en la versión {actual?.version}).{' '}
              <button className="font-semibold underline" onClick={cargarActuales} type="button">
                Cargar datos vigentes
              </button>
            </Mensaje>
          )}
          <fieldset className="grid gap-5" disabled={!puedeEditar}>
            <div>
              <label className={etiqueta} htmlFor="nombre">
                Nombre
              </label>
              <input aria-invalid={!!errores.nombre} className={input} id="nombre" maxLength={90} onChange={cambio('nombre')} value={b.nombre} />
              {errores.nombre && <p className={errorTxt}>{errores.nombre}</p>}
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={etiqueta} htmlFor="categoria">
                  Categoría
                </label>
                <select className={input} id="categoria" onChange={cambio('categoria')} value={b.categoria}>
                  <option value="">Elegí una</option>
                  {CATEGORIAS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                {errores.categoria && <p className={errorTxt}>{errores.categoria}</p>}
              </div>
              <div>
                <label className={etiqueta} htmlFor="unidad">
                  Unidad de cobro
                </label>
                <select className={input} disabled={actual?.unidadCongelada} id="unidad" onChange={cambio('unidad')} value={b.unidad}>
                  {UNIDADES.map((x) => (
                    <option key={x.id} value={x.id}>
                      Por {x.singular}
                    </option>
                  ))}
                </select>
                {actual?.unidadCongelada && <p className="mt-1 text-xs text-zinc-700">Congelada al publicarse: no se cambia.</p>}
                {errores.unidad && <p className={errorTxt}>{errores.unidad}</p>}
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-3">
              <div>
                <label className={etiqueta} htmlFor="precio">
                  Precio base ($)
                </label>
                <input aria-invalid={!!errores.precio} className={input} id="precio" inputMode="decimal" onChange={cambio('precio')} placeholder="38000" value={b.precio} />
                {errores.precio && <p className={errorTxt}>{errores.precio}</p>}
              </div>
              <div>
                <label className={etiqueta} htmlFor="minimo">
                  Mínimo contratable
                </label>
                <input aria-invalid={!!errores.minimo} className={input} id="minimo" inputMode="numeric" max={24} min={1} onChange={cambio('minimo')} type="number" value={b.minimo} />
                {errores.minimo && <p className={errorTxt}>{errores.minimo}</p>}
              </div>
              <div>
                <label className={etiqueta} htmlFor="estado">
                  Estado
                </label>
                <select className={input} id="estado" onChange={cambio('estado')} value={b.estado}>
                  {ESTADOS.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className={etiqueta} htmlFor="descripcion">
                Descripción <span className="font-normal text-zinc-700">(opcional)</span>
              </label>
              <textarea className={input} id="descripcion" maxLength={600} onChange={cambio('descripcion')} rows={3} value={b.descripcion} />
              {errores.descripcion && <p className={errorTxt}>{errores.descripcion}</p>}
            </div>
            {actual && (
              <div>
                <label className={etiqueta} htmlFor="motivo">
                  Motivo del cambio <span className="font-normal text-zinc-700">(queda en el historial)</span>
                </label>
                <input className={input} id="motivo" maxLength={200} onChange={cambio('motivo')} value={b.motivo} />
              </div>
            )}
          </fieldset>
          {mensaje && <Mensaje tipo={mensaje.tipo}>{mensaje.texto}</Mensaje>}
          <div className="flex flex-wrap gap-3">
            {puedeEditar && (
              <button className={button.primary} type="submit">
                {actual ? 'Guardar cambios' : 'Guardar servicio'}
              </button>
            )}
            <Link className={button.secondary} href="/servicios">
              Volver
            </Link>
            {actual && !actual.archivado && perfil !== 'auditor' && (
              <Link className={button.secondary} href={`/propuestas?servicio=${actual.id}`}>
                Proponer cambio
              </Link>
            )}
          </div>
          <p className="text-xs text-zinc-700">Id de operación: {opId}</p>
        </form>
      </Card>

      <Card className="h-fit" title="Simulador">
        <p className="text-sm text-zinc-600">Referencia interna, no es una cotización.</p>
        <label className={`${etiqueta} mt-4`} htmlFor="cantidad">
          Cantidad de {u.plural}
        </label>
        <input
          className={input}
          id="cantidad"
          inputMode="numeric"
          min={simulable ? minimo : 1}
          onBlur={() => sim && sim.ajustada && setCantidad(String(sim.aplicada))}
          onChange={(e) => setCantidad(e.target.value)}
          step={1}
          type="number"
          value={cantidad}
        />
        {sim ? (
          <div className="mt-4" aria-live="polite">
            {sim.aviso && <Mensaje tipo="info">{sim.aviso} Se calcula con {sim.aplicada}.</Mensaje>}
            <p className="mt-3 text-sm text-zinc-600">
              {dinero(precio)} × {sim.aplicada} {sim.aplicada === 1 ? u.singular : u.plural}
            </p>
            <p className="font-display text-4xl font-semibold tabular-nums">{dinero(sim.total)}</p>
          </div>
        ) : (
          <p className="mt-4 text-sm text-zinc-700">Completá precio y mínimo para simular.</p>
        )}
      </Card>
    </div>
  );
}
