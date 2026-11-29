import type { ReactNode } from 'react';

// Piezas de las pantallas internas: superficies claras sobre fondo papel, barra grafito, rojo REC para la acción.

export const button = {
  primary:
    'inline-flex min-h-10 items-center justify-center gap-2 rounded-panel bg-brand px-4 py-2 text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-[#b81f33] disabled:opacity-50',
  secondary:
    'inline-flex min-h-10 items-center justify-center gap-2 rounded-panel border border-console/40 bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-ink hover:bg-paper disabled:opacity-50',
};
export const input =
  'mt-1.5 w-full rounded-panel border border-console/40 bg-white px-3 py-2 text-ink outline-none transition-colors focus:border-ink focus:ring-2 focus:ring-accent/60';

/** Una pantalla interna: fila de título (con la línea roja de consola), descripción, acción y contenido. */
export function AppPage(props: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-[70dvh] bg-paper">
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-4">
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-semibold uppercase leading-none tracking-wide text-ink sm:text-4xl">
              {props.title}
            </h1>
            {props.description && <p className="mt-2 text-zinc-700">{props.description}</p>}
          </div>
          {props.action}
        </div>
        <div className="mt-6 grid gap-6">{props.children}</div>
      </main>
    </div>
  );
}

/** Módulo de consola: cabecera grafito con etiqueta, cuerpo blanco. */
export function Card(props: {
  title?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`min-w-0 overflow-hidden rounded-panel border border-console/25 bg-white ${props.className ?? ''}`}>
      {props.title && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-console/20 bg-white px-4 py-3 sm:px-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold uppercase tracking-wide text-ink">
            <span aria-hidden className="h-4 w-1 bg-ink" />
            {props.title}
          </h2>
          {props.action}
        </div>
      )}
      <div className="p-4 sm:p-6">{props.children}</div>
    </section>
  );
}

/** Lectura de medidor: número grande en Barlow Condensed. */
export function Stat(props: { label: ReactNode; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-panel border-l-4 border-ink bg-white p-4 sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-widest text-zinc-700">{props.label}</p>
      <p className="mt-1 font-display text-5xl font-semibold leading-none tabular-nums text-ink">{props.value}</p>
      {props.hint && <p className="mt-2 text-sm text-zinc-700">{props.hint}</p>}
    </div>
  );
}

const tones = {
  // rojo de grabación = publicado; ámbar de monitor = borrador / pendiente
  red: 'bg-brand text-white',
  amber: 'bg-accent text-ink',
  green: 'bg-emerald-700 text-white',
  blue: 'bg-ink text-white',
  gray: 'bg-zinc-200 text-zinc-800',
};
const dots = { red: 'bg-white', amber: 'bg-ink', green: 'bg-white', blue: 'bg-white', gray: 'bg-zinc-500' };
/** Insignia de estado, legible de lejos. */
export function Badge(props: { tone?: keyof typeof tones; children: ReactNode }) {
  const t = props.tone ?? 'gray';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 font-display text-sm font-semibold uppercase tracking-wider ${tones[t]}`}
    >
      <span aria-hidden className={`size-1.5 rounded-full ${dots[t]}`} />
      {props.children}
    </span>
  );
}

export function EmptyState(props: { title: ReactNode; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <div aria-hidden className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.3em] text-zinc-600">
        <span className="size-2.5 rounded-full border-2 border-zinc-500" />
        Sin señal
      </div>
      <p className="mt-4 font-display text-2xl font-semibold uppercase tracking-wide text-ink">{props.title}</p>
      {props.text && <p className="mt-1 max-w-sm text-sm text-zinc-700">{props.text}</p>}
      {props.action && <div className="mt-5">{props.action}</div>}
    </div>
  );
}
