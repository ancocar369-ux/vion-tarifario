'use client';
import Link from 'next/link';
import { useState } from 'react';

import { AppPage, Badge, Card, EmptyState } from '@/components/ui';
import { fechaHora } from '@/lib/tarifario/motor';
import { marcarAtendida, useSolicitudes } from '@/lib/tarifario/solicitudes';

import { BotonSecundario } from './comun';

const POR_PAGINA = 20;

export function Solicitudes() {
  const todas = useSolicitudes();
  const [filtro, setFiltro] = useState<'pendientes' | 'todas'>('pendientes');
  const [ver, setVer] = useState(POR_PAGINA);
  const lista = filtro === 'todas' ? todas : todas.filter((s) => !s.atendida);
  const pendientes = todas.filter((s) => !s.atendida).length;

  return (
    <AppPage
      description="Lo que llega desde el formulario de contacto. En esta demo se guarda solo en este navegador."
      title="Solicitudes"
    >
      <Card
        action={
          <label className="text-sm font-medium">
            Mostrar{' '}
            <select
              className="rounded-panel border border-console/30 bg-white px-2 py-1"
              onChange={(e) => { setFiltro(e.target.value as 'pendientes' | 'todas'); setVer(POR_PAGINA); }}
              value={filtro}
            >
              <option value="pendientes">Pendientes ({pendientes})</option>
              <option value="todas">Todas ({todas.length})</option>
            </select>
          </label>
        }
        title={`${pendientes} pendiente${pendientes === 1 ? '' : 's'}`}
      >
        {lista.length === 0 ? (
          <EmptyState
            text={<>Las solicitudes del <Link className="underline" href="/contacto">formulario de contacto</Link> aparecen acá.</>}
            title="No hay solicitudes"
          />
        ) : (
          <ul className="divide-y divide-console/15">
            {lista.slice(0, ver).map((s) => (
              <li className="grid gap-2 py-4 sm:grid-cols-[1fr_auto] sm:items-start" key={s.id}>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <strong className="font-display text-xl uppercase tracking-wide">{s.nombre}</strong>
                    {s.atendida ? <Badge tone="gray">Atendida</Badge> : <Badge tone="amber">Pendiente</Badge>}
                  </p>
                  <p className="break-words text-sm text-zinc-700">
                    {s.contacto} · {s.servicio}
                    {s.fecha && ` · evento ${s.fecha.split('-').reverse().join('/')}`}
                  </p>
                  <p className="mt-2 whitespace-pre-line break-words">{s.mensaje}</p>
                  <p className="mt-1 text-xs text-zinc-600">Recibida {fechaHora(s.creada)}</p>
                </div>
                <BotonSecundario onClick={() => marcarAtendida(s.id, !s.atendida)}>
                  {s.atendida ? 'Volver a pendiente' : 'Marcar atendida'}
                </BotonSecundario>
              </li>
            ))}
          </ul>
        )}
        {lista.length > ver && (
          <div className="mt-4">
            <BotonSecundario onClick={() => setVer(ver + POR_PAGINA)}>Ver más</BotonSecundario>
          </div>
        )}
      </Card>
    </AppPage>
  );
}
