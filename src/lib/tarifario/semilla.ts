// Datos sintéticos iniciales. El catálogo sale del encargo; se construye pasando 5 comandos por el motor (así los
// eventos explican el estado inicial), más 1 comando rechazado, 2 propuestas y 1 cierre agregados como antecedentes.
import { ACTORES } from './config';
import { ejecutar, huellaDe } from './motor';
import type { Comando, DatosServicio, EstadoApp, Propuesta, Servicio } from './tipos';

const HORARIO = 'Horario: lunes a viernes de 9 a 19; fines de semana solo para eventos.';

/** El catálogo tal como queda hoy (orden del encargo: srv-001 … srv-009). */
export const CATALOGO: DatosServicio[] = [
  { nombre: 'Transmisión en vivo multicámara', categoria: 'Streaming', unidad: 'evento', precio: 38000, minimo: 1, estado: 'publicado', descripcion: `Hasta 4 cámaras, switcher, gráficos y salida a plataformas de streaming. ${HORARIO}` },
  { nombre: 'Circuito cerrado deportivo para pantalla gigante', categoria: 'Circuito cerrado', unidad: 'evento', precio: 24000, minimo: 1, estado: 'publicado', descripcion: `Cobertura de torneos y partidos con repeticiones y marcador en pantalla gigante. ${HORARIO}` },
  { nombre: 'Circuito cerrado empresarial para juntas y capacitaciones', categoria: 'Circuito cerrado', unidad: 'hora', precio: 3500, minimo: 3, estado: 'publicado', descripcion: `Cámaras y proyección para salas de juntas, auditorios y capacitaciones internas. ${HORARIO}` },
  { nombre: 'Producción de programa o reality', categoria: 'Producción de contenido', unidad: 'jornada', precio: 65000, minimo: 2, estado: 'borrador', descripcion: `Equipo completo de producción, dirección de cámaras y grabación multicámara por jornada. ${HORARIO}` },
  { nombre: 'Producción corporativa premium', categoria: 'Producción de contenido', unidad: 'jornada', precio: 48000, minimo: 1, estado: 'publicado', descripcion: `Videos institucionales con guion, rodaje, iluminación y edición. ${HORARIO}` },
  { nombre: 'Unidad de exteriores con sala de control', categoria: 'Exteriores', unidad: 'evento', precio: 55000, minimo: 1, estado: 'publicado', descripcion: `Unidad móvil con sala de control, enlaces y operadores para eventos fuera del estudio. ${HORARIO}` },
  { nombre: 'Renta de estudio de 160 m² con crew', categoria: 'Renta', unidad: 'hora', precio: 2800, minimo: 4, estado: 'publicado', descripcion: `Estudio de 160 m² con ciclorama, iluminación base y crew técnico. ${HORARIO}` },
  { nombre: 'Paquete multicámara en vivo para producciones foráneas', categoria: 'Renta', unidad: 'jornada', precio: 42000, minimo: 1, estado: 'borrador', descripcion: `Equipo multicámara con operadores para producciones que vienen de otras ciudades. ${HORARIO}` },
  { nombre: 'Paquete unidad de exteriores para producciones foráneas', categoria: 'Renta', unidad: 'jornada', precio: 60000, minimo: 1, estado: 'pausado', descripcion: `Unidad de exteriores con operadores para producciones foráneas. ${HORARIO}` },
];

const vacio = (): EstadoApp => ({
  schemaVersion: 2,
  revision: 0,
  origen: { tipo: 'semilla', revisionInicial: 0 },
  servicios: [],
  propuestas: [],
  cierres: [],
  eventos: [],
  comandos: [],
});

const op = ACTORES.operacion;
const rev = ACTORES.revisor;

function datosDe(s: Servicio, cambios: Partial<DatosServicio>) {
  const { nombre, categoria, descripcion, unidad, precio, minimo, estado } = s;
  return { nombre, categoria, descripcion, unidad, precio, minimo, estado, ...cambios };
}

export function crearSemilla(): EstadoApp {
  // Cómo estaba el catálogo al importarse: los 4 comandos siguientes lo llevan al estado del encargo.
  const inicial = CATALOGO.map((s, i) =>
    i === 2 ? { ...s, precio: 3200 } : i === 4 ? { ...s, estado: 'borrador' as const } : i === 6 ? { ...s, minimo: 3 } : i === 8 ? { ...s, estado: 'publicado' as const } : s,
  );
  let e = vacio();
  const correr = (c: Comando) => {
    const r = ejecutar(e, c);
    if (!r.ok) throw new Error(`Semilla inválida (${c.id}): ${r.mensaje}`);
    e = r.estado;
  };
  const srv = (id: string) => e.servicios.find((s) => s.id === id)!;

  correr({ id: 'cmd-0001', tipo: 'IMPORTAR_CATALOGO', entidad: 'catalogo', actor: op, instante: '2026-10-01T15:00:00.000Z', revisionEsperada: null, datos: { servicios: inicial } });
  correr({ id: 'cmd-0002', tipo: 'EDITAR_SERVICIO', entidad: 'srv-003', actor: op, instante: '2026-10-08T16:30:00.000Z', revisionEsperada: 1, datos: { ...datosDe(srv('srv-003'), { precio: 3500 }), motivo: 'Actualización por costo de operadores' } });
  correr({ id: 'cmd-0003', tipo: 'EDITAR_SERVICIO', entidad: 'srv-005', actor: op, instante: '2026-10-15T17:10:00.000Z', revisionEsperada: 1, datos: { ...datosDe(srv('srv-005'), { estado: 'publicado' }), motivo: 'Ventas ya lo puede ofrecer' } });
  correr({ id: 'cmd-0004', tipo: 'EDITAR_SERVICIO', entidad: 'srv-007', actor: op, instante: '2026-10-22T18:00:00.000Z', revisionEsperada: 1, datos: { ...datosDe(srv('srv-007'), { minimo: 4 }), motivo: 'El montaje de luces lleva una hora' } });

  // Cierre de octubre: foto congelada de los publicados en ese momento (srv-009 todavía estaba publicado).
  const lineasOctubre = e.servicios
    .filter((s) => s.estado === 'publicado')
    .map((s) => ({ servicioId: s.id, nombre: s.nombre, categoria: s.categoria, unidad: s.unidad, precio: s.precio, minimo: s.minimo }));

  correr({ id: 'cmd-0005', tipo: 'EDITAR_SERVICIO', entidad: 'srv-009', actor: op, instante: '2026-11-05T15:45:00.000Z', revisionEsperada: 1, datos: { ...datosDe(srv('srv-009'), { estado: 'pausado' }), motivo: 'Unidad en mantenimiento' } });

  // Comando rechazado: llegó con una versión vieja de srv-001. No generó eventos ni cambió la revisión.
  const rechazado: Comando = { id: 'cmd-0006', tipo: 'EDITAR_SERVICIO', entidad: 'srv-001', actor: op, instante: '2026-11-06T16:20:00.000Z', revisionEsperada: 0, datos: { ...datosDe(srv('srv-001'), { precio: 40000 }) } };
  const r6 = ejecutar(e, rechazado);
  e = {
    ...e,
    comandos: [
      ...e.comandos,
      { ...rechazado, estado: 'rechazado', huella: huellaDe(rechazado), revisionResultante: null, resultado: null, motivoRechazo: r6.ok ? null : r6.mensaje, eventos: [] },
    ],
  };

  const propuestas: Propuesta[] = [
    { id: 'prp-001', servicioId: 'srv-001', versionPartida: 1, cambios: { precio: 41000 }, motivo: 'Subieron los costos del enlace y del personal de cámaras.', creadoPor: op, creadoEn: '2026-11-20T17:00:00.000Z', estado: 'pendiente', decididoPor: null, decididoEn: null, motivoDecision: null, eventoAjusteId: null },
    { id: 'prp-002', servicioId: 'srv-007', versionPartida: 2, cambios: { precio: 2500 }, motivo: 'Igualar el precio de otros estudios de la zona.', creadoPor: op, creadoEn: '2026-11-10T16:00:00.000Z', estado: 'rechazada', decididoPor: rev, decididoEn: '2026-11-11T15:30:00.000Z', motivoDecision: 'Con crew incluido, ese precio no cubre el costo técnico.', eventoAjusteId: null },
  ];
  return {
    ...e,
    propuestas,
    cierres: [{ id: 'cie-001', nombre: 'Tarifario octubre 2026', instante: '2026-10-31T23:00:00.000Z', creadoPor: rev, lineas: lineasOctubre }],
  };
}

/** Copia en formato v1 (solo servicios) para probar la migración. */
export function copiaV1() {
  return {
    schemaVersion: 1,
    servicios: crearSemilla().servicios.map(({ id, nombre, categoria, descripcion, unidad, precio, minimo, estado }) => ({ id, nombre, categoria, descripcion, unidad, precio, minimo, estado })),
  };
}
