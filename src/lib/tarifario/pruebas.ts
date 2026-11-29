// Pruebas del motor sobre datos aislados (adaptador en memoria y reloj fijo). Se corren desde Control y exportación.
import { ACTORES } from './config';
import { adaptadorMemoria, cargar, confirmar, prepararRestauracion } from './almacen';
import { calcularPorBases, conciliar, ejecutar, filtrarEventos, metricas, simular } from './motor';
import { copiaV1, crearSemilla } from './semilla';
import type { Comando, EstadoApp, Servicio } from './tipos';

const RELOJ = '2026-12-01T15:00:00.000Z';
const op = ACTORES.operacion;
const rev = ACTORES.revisor;
const aud = ACTORES.auditor;

export interface ResultadoPrueba {
  nombre: string;
  ok: boolean;
  detalle: string;
}

const datos = (s: Servicio, c: Record<string, unknown> = {}) => ({
  nombre: s.nombre,
  categoria: s.categoria,
  descripcion: s.descripcion,
  unidad: s.unidad,
  precio: s.precio,
  minimo: s.minimo,
  estado: s.estado,
  ...c,
});

const cmd = (c: Partial<Comando> & Pick<Comando, 'id' | 'tipo'>): Comando => ({
  entidad: 'catalogo',
  actor: op,
  instante: RELOJ,
  revisionEsperada: null,
  datos: {},
  ...c,
});

const nuevo = { nombre: 'Cobertura de torneo escolar', categoria: 'Circuito cerrado', descripcion: '', unidad: 'evento', precio: 18000, minimo: 1, estado: 'publicado' };

export function correrPruebas(): ResultadoPrueba[] {
  const r: ResultadoPrueba[] = [];
  const probar = (nombre: string, f: () => string | true) => {
    try {
      const x = f();
      r.push({ nombre, ok: x === true, detalle: x === true ? 'Pasa' : x });
    } catch (e) {
      r.push({ nombre, ok: false, detalle: `Error: ${(e as Error).message}` });
    }
  };
  const semilla = () => crearSemilla();
  const srv = (e: EstadoApp, id: string) => e.servicios.find((s) => s.id === id)!;

  probar('Semilla: 9 servicios, 6 comandos (5 aplicados con revisiones 1 a 5, 1 rechazado sin eventos)', () => {
    const e = semilla();
    const ap = e.comandos.filter((c) => c.estado === 'aplicado');
    const re = e.comandos.filter((c) => c.estado === 'rechazado');
    const revs = ap.map((c) => c.revisionResultante).join(',');
    if (e.servicios.length !== 9) return `Hay ${e.servicios.length} servicios`;
    if (e.comandos.length !== 6 || ap.length !== 5 || re.length !== 1) return 'Cantidad de comandos incorrecta';
    if (revs !== '1,2,3,4,5') return `Revisiones ${revs}`;
    if (re[0].eventos.length || e.eventos.some((ev) => ev.comandoId === re[0].id)) return 'El rechazado tiene eventos';
    if (e.propuestas.length !== 2 || e.cierres.length !== 1) return 'Faltan propuestas o cierre';
    return conciliar(e).cuadra || 'La conciliación de la semilla no cuadra';
  });

  probar('Primera visita carga la semilla; una lista guardada vacía no se vuelve a sembrar', () => {
    const a = adaptadorMemoria();
    const c1 = cargar(a, RELOJ);
    if (c1.tipo !== 'ok' || c1.estado.servicios.length !== 9) return 'No cargó la semilla';
    const vacia = { ...c1.estado, servicios: [], eventos: [], comandos: [], propuestas: [], cierres: [], revision: 0 };
    const b = adaptadorMemoria(JSON.stringify(vacia));
    const c2 = cargar(b, RELOJ);
    return (c2.tipo === 'ok' && c2.estado.servicios.length === 0) || 'Volvió a sembrar sobre una lista vacía';
  });

  probar('Simulador: servicio 3 con 2 horas avisa mínimo 3 y muestra $10.500', () => {
    const s = simular(srv(semilla(), 'srv-003'), 2);
    return (s.aplicada === 3 && s.total === 10500 && s.aviso === 'El mínimo contratable es 3 horas.') || JSON.stringify(s);
  });

  probar('Fixture: 2 jornadas a 1000 y 3 horas a 100 totalizan 2300 en dos bases', () => {
    const x = calcularPorBases([
      { unidad: 'jornada', cantidad: 2, precio: 1000 },
      { unidad: 'hora', cantidad: 3, precio: 100 },
    ]);
    const j = x.bases.find((b) => b.unidad === 'jornada');
    const h = x.bases.find((b) => b.unidad === 'hora');
    return (x.total === 2300 && x.bases.length === 2 && j?.cantidad === 2 && j.subtotal === 2000 && h?.cantidad === 3 && h.subtotal === 300) || JSON.stringify(x);
  });

  probar('Promedio: solo Publicados; sin publicados da «Sin servicios publicados»', () => {
    const e = semilla();
    const m = metricas(e.servicios);
    const pub = e.servicios.filter((s) => s.estado === 'publicado');
    const esperado = Math.round((pub.reduce((t, s) => t + s.precio, 0) / pub.length) * 100) / 100;
    if (m.promedioPublicados !== esperado || m.publicados !== 6) return `Promedio ${m.promedioPublicados}`;
    const sinPub = metricas(e.servicios.map((s) => ({ ...s, estado: 'borrador' as const })));
    return sinPub.promedioPublicados === null || 'Con todo en Borrador el promedio no es «sin datos»';
  });

  probar('Formulario rechaza nombre repetido, precio en cero y mínimo fuera de 1 a 24', () => {
    const e = semilla();
    const casos = [
      { ...nuevo, nombre: 'transmision en vivo  MULTICÁMARA' },
      { ...nuevo, precio: 0 },
      { ...nuevo, minimo: 0 },
      { ...nuevo, minimo: 25 },
    ];
    for (const [i, d] of casos.entries()) {
      const x = ejecutar(e, cmd({ id: `t-val-${i}`, tipo: 'CREAR_SERVICIO', datos: d }));
      if (x.ok || x.codigo !== 'VALIDACION') return `Caso ${i} no se rechazó`;
    }
    return true;
  });

  probar('Alta nueva aparece en la lista y en los contadores', () => {
    const e = semilla();
    const x = ejecutar(e, cmd({ id: 't-alta', tipo: 'CREAR_SERVICIO', datos: nuevo }));
    if (!x.ok) return x.mensaje;
    const m0 = metricas(e.servicios);
    const m1 = metricas(x.estado.servicios);
    return (m1.activos === m0.activos + 1 && m1.publicados === m0.publicados + 1) || 'Los contadores no cambiaron';
  });

  probar('Duplicar crea una copia en Borrador terminada en «(copia)»', () => {
    const x = ejecutar(semilla(), cmd({ id: 't-dup', tipo: 'DUPLICAR_SERVICIO', entidad: 'srv-001' }));
    if (!x.ok) return x.mensaje;
    const c = srv(x.estado, x.resultado.entidadId);
    return (c.estado === 'borrador' && c.nombre.endsWith('(copia)')) || c.nombre;
  });

  probar('Archivar saca el servicio de contadores y conserva el registro y su historial', () => {
    const e = semilla();
    const x = ejecutar(e, cmd({ id: 't-arch', tipo: 'ARCHIVAR_SERVICIO', entidad: 'srv-002', revisionEsperada: 1 }));
    if (!x.ok) return x.mensaje;
    const m = metricas(x.estado.servicios);
    if (m.activos !== 8 || m.publicados !== 5) return 'Sigue en los contadores';
    if (!srv(x.estado, 'srv-002')?.archivado) return 'Se borró el registro';
    return x.estado.eventos.filter((ev) => ev.entidadId === 'srv-002').length === 2 || 'Se perdió historial';
  });

  probar('Mismo id y mismos datos: un solo efecto y el mismo resultado; otros datos: rechazo sin escribir', () => {
    const e = semilla();
    const c = cmd({ id: 't-idem', tipo: 'CREAR_SERVICIO', datos: nuevo });
    const a = ejecutar(e, c);
    if (!a.ok) return a.mensaje;
    const b = ejecutar(a.estado, { ...c, instante: '2026-12-01T15:00:05.000Z' });
    if (!b.ok || !b.repetido || b.estado !== a.estado || b.resultado !== a.resultado) return 'El segundo envío tuvo efecto';
    const d = ejecutar(a.estado, { ...c, datos: { ...nuevo, precio: 19000 } });
    return (!d.ok && d.codigo === 'ID_REUTILIZADO') || 'Aceptó el mismo id con otros datos';
  });

  probar('Revisión desactualizada: conflicto explícito y ninguna escritura', () => {
    const e = semilla();
    const x = ejecutar(e, cmd({ id: 't-conf', tipo: 'EDITAR_SERVICIO', entidad: 'srv-003', revisionEsperada: 1, datos: datos(srv(e, 'srv-003'), { precio: 3600 }) }));
    if (x.ok || x.codigo !== 'CONFLICTO') return 'No hubo conflicto';
    const y = ejecutar(e, cmd({ id: 't-conf', tipo: 'EDITAR_SERVICIO', entidad: 'srv-003', revisionEsperada: 2, datos: datos(srv(e, 'srv-003'), { precio: 3600 }) }));
    return (y.ok && srv(y.estado, 'srv-003').precio === 3600 && srv(e, 'srv-003').precio === 3500) || 'Tras actualizar no se pudo guardar';
  });

  probar('Fallo del guardado: estado intacto; reintentar con el mismo id guarda una sola vez', () => {
    const e = semilla();
    const a = adaptadorMemoria(JSON.stringify(e));
    const antes = a.dato;
    a.fallar = true;
    const c = cmd({ id: 't-fallo', tipo: 'CREAR_SERVICIO', datos: nuevo });
    const f = confirmar(e, c, a);
    if (f.respuesta.ok || f.respuesta.codigo !== 'FALLO_GUARDADO' || f.estado !== e || a.dato !== antes) return 'El fallo cambió algo';
    a.fallar = false;
    const ok = confirmar(f.estado, c, a);
    const otra = confirmar(ok.estado, c, a);
    if (!ok.respuesta.ok || a.escrituras !== 1 || !otra.respuesta.ok || !otra.respuesta.repetido || a.escrituras !== 1) return 'Se guardó más de una vez';
    return ok.estado.servicios.length === 10 || 'Cantidad de servicios incorrecta';
  });

  probar('Unidad congelada: no se puede pasar a jornada un servicio publicado por hora', () => {
    const e = semilla();
    const x = ejecutar(e, cmd({ id: 't-unidad', tipo: 'EDITAR_SERVICIO', entidad: 'srv-003', revisionEsperada: 2, datos: datos(srv(e, 'srv-003'), { unidad: 'jornada' }) }));
    return (!x.ok && !!x.errores?.unidad) || 'Dejó cambiar la unidad';
  });

  probar('Permisos en el motor: Auditor no cambia datos, Revisor no edita, Operación no decide', () => {
    const e = semilla();
    const casos: Comando[] = [
      cmd({ id: 't-p1', tipo: 'CREAR_SERVICIO', actor: aud, datos: nuevo }),
      cmd({ id: 't-p2', tipo: 'EDITAR_SERVICIO', actor: rev, entidad: 'srv-001', revisionEsperada: 1, datos: datos(srv(e, 'srv-001'), { precio: 1 }) }),
      cmd({ id: 't-p3', tipo: 'DECIDIR_PROPUESTA', actor: op, entidad: 'prp-001', datos: { decision: 'aprobar' } }),
      cmd({ id: 't-p4', tipo: 'CREAR_PROPUESTA', actor: aud, entidad: 'srv-001', revisionEsperada: 1, datos: { cambios: { precio: 1 }, motivo: 'prueba de permisos' } }),
    ];
    for (const c of casos) {
      const x = ejecutar(e, c);
      if (x.ok || x.codigo !== 'SIN_PERMISO') return `${c.id} no se rechazó por permiso`;
    }
    return true;
  });

  probar('Propuesta: no mueve el catálogo y su creador no puede aprobarla', () => {
    const e = semilla();
    const p = ejecutar(e, cmd({ id: 't-prp', tipo: 'CREAR_PROPUESTA', actor: rev, entidad: 'srv-002', revisionEsperada: 1, datos: { cambios: { precio: 26000 }, motivo: 'Ajuste por inflación' } }));
    if (!p.ok) return p.mensaje;
    if (JSON.stringify(p.estado.servicios) !== JSON.stringify(e.servicios)) return 'La propuesta cambió servicios';
    const d = ejecutar(p.estado, cmd({ id: 't-prp-d', tipo: 'DECIDIR_PROPUESTA', actor: rev, entidad: p.resultado.entidadId, datos: { decision: 'aprobar' } }));
    return (!d.ok && d.codigo === 'MISMO_CREADOR') || 'El creador pudo aprobar';
  });

  probar('Aprobar crea un ajuste vinculado, no reescribe antecedentes y el cierre conserva sus precios', () => {
    const e = semilla();
    const d = ejecutar(e, cmd({ id: 't-apr', tipo: 'DECIDIR_PROPUESTA', actor: rev, entidad: 'prp-001', datos: { decision: 'aprobar', motivo: 'ok' } }));
    if (!d.ok) return d.mensaje;
    const p = d.estado.propuestas.find((x) => x.id === 'prp-001')!;
    const aj = d.estado.eventos.find((x) => x.id === p.eventoAjusteId);
    if (!aj || aj.tipo !== 'correccion' || aj.propuestaId !== 'prp-001') return 'No hay ajuste vinculado';
    if (p.decididoPor?.id === p.creadoPor.id) return 'Creador y decisor iguales';
    if (JSON.stringify(d.estado.eventos.slice(0, e.eventos.length)) !== JSON.stringify(e.eventos)) return 'Se reescribieron eventos';
    if (d.estado.cierres[0].lineas.find((l) => l.servicioId === 'srv-001')?.precio !== 38000) return 'El cierre cambió';
    return (srv(d.estado, 'srv-001').precio === 41000 && conciliar(d.estado).cuadra) || 'No cuadra tras aprobar';
  });

  probar('Copia v1: migrar conserva ids y cantidades (revisión 1, sin eventos ni comandos)', () => {
    const v1 = copiaV1();
    const x = prepararRestauracion(JSON.stringify(v1), RELOJ);
    if (!x.ok) return x.errores.join(' ');
    const e = x.estado;
    const igual = v1.servicios.every((s) => {
      const m = e.servicios.find((y) => y.id === s.id);
      return m && m.precio === s.precio && m.minimo === s.minimo;
    });
    return (x.migrada && igual && e.revision === 1 && !e.eventos.length && !e.comandos.length && e.servicios.length === v1.servicios.length) || 'La migración cambió datos';
  });

  probar('Copias inválidas (referencia inexistente, cortada, ids repetidos) se rechazan completas', () => {
    const e = semilla();
    const malaRef = { ...e, propuestas: [{ ...e.propuestas[0], servicioId: 'srv-999' }] };
    const dup = { ...e, servicios: [...e.servicios, e.servicios[0]] };
    const texto = JSON.stringify(e);
    const casos = [JSON.stringify(malaRef), texto.slice(0, texto.length / 2), JSON.stringify(dup), JSON.stringify({ schemaVersion: 7, servicios: [] })];
    for (const [i, t] of casos.entries()) if (prepararRestauracion(t, RELOJ).ok) return `La copia ${i} se aceptó`;
    return true;
  });

  probar('Historial: filtro por período con límites inclusivos (reloj fijo, hora de México)', () => {
    const e = semilla();
    // cmd-0002 fue el 8/10 a las 10:30 de México; cmd-0004 el 22/10 a las 12:00.
    const x = filtrarEventos(e.eventos, { desde: '2026-10-08', hasta: '2026-10-22' });
    const ids = x.map((ev) => ev.comandoId).join(',');
    return ids === 'cmd-0002,cmd-0003,cmd-0004' || ids;
  });

  return r;
}
