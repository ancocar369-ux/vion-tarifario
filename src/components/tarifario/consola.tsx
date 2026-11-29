'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

import { button } from '@/components/ui';
import { ACTORES, nombrePerfil } from '@/lib/tarifario/config';
import { prepararRestauracion } from '@/lib/tarifario/almacen';
import { reiniciarConSemilla, restaurarCopia, salir, useCarga, usePerfil } from '@/lib/tarifario/tienda';

import { AVISO_DEMO, Dialogo, Mensaje } from './comun';

/** Envuelve las pantallas internas: pide perfil de demo, carga los datos y muestra el perfil activo. */
export function Consola({ children }: { children: ReactNode }) {
  const perfil = usePerfil();
  const carga = useCarga();
  const router = useRouter();

  useEffect(() => {
    if (perfil === null) router.replace('/');
  }, [perfil, router]);

  if (!perfil || !carga) return <div className="min-h-[60dvh]" aria-busy="true" />;
  if (carga.tipo === 'error') return <DatosDanados mensaje={carga.mensaje} errores={carga.errores} />;

  const actor = ACTORES[perfil];
  return (
    <>
      <div className="border-b border-black/30 bg-console text-sm text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
          <p>
            Perfil <strong>{nombrePerfil(perfil)}</strong> · {actor.nombre}
            <span className="hidden text-zinc-300 md:inline"> · {AVISO_DEMO}</span>
          </p>
          <button
            className="font-semibold uppercase tracking-wide text-accent underline underline-offset-4 hover:text-white"
            onClick={() => {
              salir();
              router.replace('/');
            }}
            type="button"
          >
            Cambiar perfil
          </button>
        </div>
      </div>
      {carga.aviso && (
        <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
          <Mensaje tipo="info">{carga.aviso}</Mensaje>
        </div>
      )}
      {children}
    </>
  );
}

function DatosDanados({ mensaje, errores }: { mensaje: string; errores: string[] }) {
  const [error, setError] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="font-display text-4xl font-semibold uppercase">No pudimos abrir el tarifario</h1>
      <p className="mt-2 text-zinc-700">
        {mensaje} No tocamos nada: la copia guardada sigue igual. Podés restaurar una copia JSON o volver a los datos de
        ejemplo.
      </p>
      {errores.length > 0 && (
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-red-800">
          {errores.slice(0, 10).map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {error && (
        <div className="mt-4">
          <Mensaje tipo="error">{error}</Mensaje>
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <label className={`${button.primary} cursor-pointer`}>
          Restaurar copia JSON
          <input
            accept="application/json,.json"
            className="sr-only"
            onChange={async (ev) => {
              const f = ev.target.files?.[0];
              if (!f) return;
              const v = prepararRestauracion(await f.text(), new Date().toISOString());
              if (!v.ok) return setError(`La copia no es válida: ${v.errores.slice(0, 3).join(' ')}`);
              if (!window.confirm(`¿Restaurar la copia con ${v.estado.servicios.length} servicios?`)) return;
              const r = restaurarCopia(v.estado);
              if (!r.ok) setError(r.mensaje);
            }}
            type="file"
          />
        </label>
        <button className={button.secondary} onClick={() => setConfirmar(true)} type="button">
          Volver a los datos de ejemplo
        </button>
        <Link className={button.secondary} href="/">
          Ir a la entrada
        </Link>
      </div>
      <Dialogo abierto={confirmar} onCerrar={() => setConfirmar(false)} titulo="¿Reemplazar por los datos de ejemplo?">
        <p className="text-sm text-zinc-600">Se pierde la copia dañada de este navegador. Solo se toca la clave de esta app.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button className={button.secondary} onClick={() => setConfirmar(false)} type="button">
            Cancelar
          </button>
          <button
            className={button.primary}
            onClick={() => {
              const r = reiniciarConSemilla();
              if (!r.ok) setError(r.mensaje);
              setConfirmar(false);
            }}
            type="button"
          >
            Reemplazar
          </button>
        </div>
      </Dialogo>
    </main>
  );
}
