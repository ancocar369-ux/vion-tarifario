import { hasShell } from '@/lib/site';

export function SiteFooter() {
  if (!hasShell()) return null;
  return (
    <footer className="border-t-4 border-brand bg-ink py-6 text-sm text-zinc-300">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
        <p>© Vion Casa Productora · Tarifario interno de demostración</p>
        <p aria-hidden className="font-display uppercase tracking-[0.3em] text-zinc-400">CH 01 · CH 02 · PGM</p>
      </div>
    </footer>
  );
}
