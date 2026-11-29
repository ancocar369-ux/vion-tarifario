'use client';
import { useEffect, useRef, type ReactNode } from 'react';

import { Badge, button } from '@/components/ui';
import { ACTORES, nombreEstado } from '@/lib/tarifario/config';
import { useCarga, usePerfil } from '@/lib/tarifario/tienda';
import type { EstadoApp, EstadoServicio, PerfilId } from '@/lib/tarifario/tipos';

/** Solo dentro de <Consola>, que no muestra nada hasta tener los datos cargados. */
export function useEstado(): EstadoApp {
  const c = useCarga();
  if (!c || c.tipo !== 'ok') throw new Error('Datos no cargados');
  return c.estado;
}

export function usePerfilActual(): PerfilId {
  return usePerfil() ?? 'auditor';
}

export const actorActual = (p: PerfilId) => ACTORES[p];

const tonos: Record<EstadoServicio, 'red' | 'amber' | 'gray'> = { publicado: 'red', borrador: 'amber', pausado: 'gray' };
export function InsigniaEstado({ estado, archivado }: { estado: EstadoServicio; archivado?: boolean }) {
  if (archivado) return <Badge tone="gray">Archivado</Badge>;
  return <Badge tone={tonos[estado]}>{nombreEstado(estado)}</Badge>;
}

export function Mensaje({ tipo, children }: { tipo: 'ok' | 'error' | 'info'; children: ReactNode }) {
  const estilos = {
    ok: 'border-l-4 border-emerald-700 bg-white text-ink',
    error: 'border-l-4 border-brand bg-white text-red-900',
    info: 'border-l-4 border-accent bg-white text-ink',
  };
  return (
    <div className={`rounded-panel border px-4 py-3 text-sm ${estilos[tipo]}`} role={tipo === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

/** Diálogo modal accesible (Escape cierra, el foco queda adentro). */
export function Dialogo(props: { abierto: boolean; titulo: string; onCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (props.abierto && !d.open) d.showModal();
    if (!props.abierto && d.open) d.close();
  }, [props.abierto]);
  return (
    <dialog
      aria-labelledby="dialogo-titulo"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-panel border-t-4 border-ink p-0 shadow-xl backdrop:bg-ink/70"
      onClose={props.onCerrar}
      ref={ref}
    >
      <div className="p-5">
        <h2 className="font-display text-2xl font-semibold uppercase tracking-wide text-ink" id="dialogo-titulo">
          {props.titulo}
        </h2>
        <div className="mt-3">{props.children}</div>
      </div>
    </dialog>
  );
}

export function descargar(texto: string, nombre: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}

/** "38.000", "38000", "3.500,50" → número (formato argentino/mexicano tolerante). */
export function leerNumero(t: string): number {
  let s = t.replace(/[\s$]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return s === '' ? Number.NaN : Number(s);
}

export function BotonSecundario(props: { onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button className={button.secondary} disabled={props.disabled} onClick={props.onClick} type="button">
      {props.children}
    </button>
  );
}

/** Aviso fijo de pantalla: la entrada y los perfiles son de demo. */
export const AVISO_DEMO =
  'Entrada de demostración: la clave está escrita en el código y los perfiles son locales de este navegador. No es seguridad real.';

/** Mensaje de éxito que una pantalla deja para la siguiente (por ejemplo, del formulario a la lista). */
export const flash = { mensaje: '' };
