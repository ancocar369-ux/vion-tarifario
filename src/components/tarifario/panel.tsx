'use client';
import Link from 'next/link';

import { AppPage, Card, Stat, button } from '@/components/ui';
import { dinero, fechaHora, metricas } from '@/lib/tarifario/motor';

import { useEstado, usePerfilActual } from './comun';

export function Panel() {
  const estado = useEstado();
  const perfil = usePerfilActual();
  const m = metricas(estado.servicios);
  const pendientes = estado.propuestas.filter((p) => p.estado === 'pendiente').length;
  const ultimos = estado.eventos.slice(-5).reverse();
  return (
    <AppPage
      action={
        perfil === 'operacion' ? (
          <Link className={button.primary} href="/servicios/nuevo">
            Nuevo servicio
          </Link>
        ) : null
      }
      description="Qué está publicado hoy y a qué precio de referencia."
      title="Panel"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat hint={`${m.activos} servicios activos`} label="Publicados" value={m.publicados} />
        <Stat label="En borrador" value={m.borrador} />
        <Stat label="Pausados" value={m.pausados} />
        <Stat
          hint="Solo cuentan los Publicados"
          label="Precio promedio"
          value={m.promedioPublicados === null ? <span className="text-xl">Sin servicios publicados</span> : dinero(m.promedioPublicados)}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card title="Por categoría">
          <table className="w-full text-left text-sm">
            <thead className="text-zinc-700">
              <tr>
                <th className="py-2 pr-3 font-medium">Categoría</th>
                <th className="py-2 pr-3 text-right font-medium">Publicados</th>
                <th className="hidden py-2 pr-3 text-right font-medium sm:table-cell">Activos</th>
                <th className="hidden py-2 text-right font-medium sm:table-cell">Promedio publicado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {m.porCategoria.map((c) => (
                <tr key={c.categoria}>
                  <td className="py-3 pr-3">
                    {c.categoria}
                    <span className="block text-zinc-700 sm:hidden">
                      {c.total} activos · {c.promedio === null ? 'Sin publicados' : dinero(c.promedio)}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-right text-lg font-semibold tabular-nums">{c.publicados}</td>
                  <td className="hidden py-3 pr-3 text-right tabular-nums sm:table-cell">{c.total}</td>
                  <td className="hidden py-3 text-right tabular-nums sm:table-cell">{c.promedio === null ? 'Sin publicados' : dinero(c.promedio)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <div className="grid h-fit gap-6">
          <Card title="Propuestas pendientes">
            <p className="font-display text-4xl font-semibold tabular-nums">{pendientes}</p>
            <Link className={`${button.secondary} mt-4`} href="/propuestas">
              Ver propuestas
            </Link>
          </Card>
          <Card action={<Link className="text-sm font-medium underline" href="/historial">Ver todo</Link>} title="Últimos movimientos">
            <ul className="grid gap-3 text-sm">
              {ultimos.map((e) => (
                <li key={e.id}>
                  <p className="font-medium">{e.efecto}</p>
                  <p className="text-zinc-700">
                    {e.entidadId} · {fechaHora(e.instante)} · {e.actor.nombre}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </AppPage>
  );
}
