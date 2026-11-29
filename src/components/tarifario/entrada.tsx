'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { AVISO_DEMO } from '@/components/tarifario/comun';
import { button, input } from '@/components/ui';
import { CLAVE_PANEL, PERFILES } from '@/lib/tarifario/config';
import { entrar } from '@/lib/tarifario/tienda';
import type { PerfilId } from '@/lib/tarifario/tipos';

export function Entrada() {
  const router = useRouter();
  const [clave, setClave] = useState('');
  const [perfil, setPerfil] = useState<PerfilId>('operacion');
  const [error, setError] = useState('');

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (clave !== CLAVE_PANEL) {
      setError('La clave no coincide.');
      return;
    }
    setError('');
    entrar(perfil);
    router.push('/panel');
  }

  return (
    <main className="bg-paper">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:py-16">
        {/* Monitor de programa */}
        <section className="relative overflow-hidden rounded-panel bg-ink p-6 text-white sm:p-10">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:repeating-linear-gradient(0deg,#fff_0_1px,transparent_1px_4px)]"
          />
          <div className="relative flex items-center justify-between font-display text-sm font-semibold uppercase tracking-[0.25em]">
            <span className="flex items-center gap-2 text-white">
              <span aria-hidden className="rec-dot size-2.5 rounded-full bg-brand shadow-[0_0_10px_#d7263d]" />
              Vion Casa Productora
            </span>
            <span aria-hidden className="hidden text-zinc-400 sm:inline">PGM · 01</span>
          </div>
          <h1 className="relative mt-10 font-display text-6xl font-bold uppercase leading-[0.9] sm:text-7xl lg:mt-16 lg:text-8xl">
            Tarifario
            <br />
            <span className="text-zinc-300">de servicios</span>
          </h1>
          <p className="relative mt-6 max-w-md text-lg text-zinc-200">
            Un solo catálogo con el precio vigente de cada transmisión, circuito cerrado y rodaje.
          </p>
          <dl className="relative mt-10 grid grid-cols-2 gap-3 border-t border-console pt-5 text-sm">
            <div className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 rounded-full bg-brand" />
              <dt className="font-display text-base font-semibold uppercase tracking-wider">Publicado</dt>
              <dd className="sr-only">rojo</dd>
            </div>
            <div className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 rounded-full bg-accent" />
              <dt className="font-display text-base font-semibold uppercase tracking-wider text-accent">Borrador</dt>
              <dd className="sr-only">ámbar</dd>
            </div>
          </dl>
        </section>

        {/* Entrada */}
        <section aria-labelledby="entrar-titulo" className="self-center">
          <h2 className="font-display text-3xl font-semibold uppercase tracking-wide text-ink" id="entrar-titulo">
            Entrar al panel
          </h2>
          <p className="mt-1 text-zinc-700">Elegí tu perfil y escribí la clave.</p>

          <form className="mt-6 grid gap-6" noValidate onSubmit={enviar}>
            <fieldset>
              <legend className="text-xs font-semibold uppercase tracking-widest text-zinc-700">Perfil</legend>
              <div className="mt-2 grid gap-2">
                {PERFILES.map((p) => (
                  <label
                    className="flex cursor-pointer items-start gap-3 rounded-panel border-2 border-console/25 bg-white p-3 transition-colors hover:border-console has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
                    key={p.id}
                  >
                    <input
                      checked={perfil === p.id}
                      className="mt-1 size-4 accent-[#d7263d] focus-visible:outline-none"
                      name="perfil"
                      onChange={() => setPerfil(p.id)}
                      type="radio"
                      value={p.id}
                    />
                    <span>
                      <span className="block font-display text-xl font-semibold uppercase leading-tight tracking-wide">{p.nombre}</span>
                      <span className="block text-sm opacity-90">{p.detalle}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label className="text-xs font-semibold uppercase tracking-widest text-zinc-700" htmlFor="clave">
                Clave del panel
              </label>
              <input
                aria-describedby={error ? 'clave-error pista' : 'pista'}
                aria-invalid={error ? true : undefined}
                autoComplete="current-password"
                className={`${input} text-lg ${error ? 'border-brand' : ''}`}
                id="clave"
                onChange={(e) => setClave(e.target.value)}
                type="password"
                value={clave}
              />
              {error && (
                <p className="mt-2 font-semibold text-red-800" id="clave-error" role="alert">
                  {error}
                </p>
              )}
              <p className="mt-2 text-xs text-zinc-700" id="pista">
                Clave de demo: <span className="font-mono font-semibold">vion2026</span>
              </p>
            </div>

            <button className={`${button.primary} min-h-12 text-base`} type="submit">
              <span aria-hidden className="size-2 rounded-full bg-white" />
              Entrar
            </button>
          </form>

          <p className="mt-6 border-l-4 border-accent bg-white px-4 py-3 text-sm text-ink" role="note">
            {AVISO_DEMO}
          </p>
          <p className="mt-4 text-sm text-zinc-700">
            ¿Querés pedir una cotización?{' '}
            <Link className="font-semibold text-ink underline underline-offset-4" href="/contacto">
              Escribinos
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
