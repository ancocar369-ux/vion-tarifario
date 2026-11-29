// Motor de reglas del tarifario: funciones puras, sin React ni localStorage. Reciben el estado confirmado y un comando
// y devuelven el estado nuevo o un rechazo, sin tocar el estado recibido.
import { CATEGORIAS, ESTADOS, PERMISOS, UNIDADES, ZONA_HORARIA, nombreEstado, unidad } from './config';
import type {
  Actor,
  CambiosPropuesta,
  Categoria,
  Cierre,
  Comando,
  ComandoRegistrado,
  DatosServicio,
  EstadoApp,
  EstadoServicio,
  Evento,
  Propuesta,
  Rechazo,
  Respuesta,
  Servicio,
  TipoEvento,
  Unidad,
} from './tipos';

// ---------- Formatos ----------

export const redondear = (n: number) => Math.round(n * 100) / 100;

export function dinero(n: number) {
  return `$${n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function fechaHora(iso: string, zona = ZONA_HORARIA) {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: zona,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

/** Día calendario (AAAA-MM-DD) de un instante en la zona configurada. */
export function diaEnZona(iso: string, zona = ZONA_HORARIA) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

export const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** JSON con claves ordenadas: dos comandos con los mismos datos dan la misma huella. */
export function jsonEstable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(jsonEstable).join(',')}]`;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${jsonEstable(o[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v);
}

export const huellaDe = (c: Comando) =>
  jsonEstable({
    tipo: c.tipo,
    entidad: c.entidad,
    actor: c.actor.id,
    revisionEsperada: c.revisionEsperada,
    datos: c.datos,
  });

function siguienteId(prefijo: string, ids: string[], digitos: number) {
  let max = 0;
  for (const id of ids) {
    const m = id.match(/-(\d+)$/);
    if (id.startsWith(prefijo) && m) max = Math.max(max, Number(m[1]));
  }
  return `${prefijo}${String(max + 1).padStart(digitos, '0')}`;
}

// ---------- Validación del servicio ----------

export function validarDatosServicio(
  d: Partial<Record<keyof DatosServicio, unknown>>,
  servicios: Servicio[],
  propioId: string | null,
): { ok: true; datos: DatosServicio } | { ok: false; errores: Record<string, string> } {
  const errores: Record<string, string> = {};
  const nombre = typeof d.nombre === 'string' ? d.nombre.replace(/\s+/g, ' ').trim() : '';
  if (nombre.length < 3) errores.nombre = 'Poné un nombre de al menos 3 letras.';
  else if (nombre.length > 90) errores.nombre = 'El nombre no puede pasar de 90 caracteres.';
  else if (
    servicios.some((s) => !s.archivado && s.id !== propioId && normalizar(s.nombre) === normalizar(nombre))
  )
    errores.nombre = 'Ya hay un servicio con ese nombre.';

  if (!CATEGORIAS.includes(d.categoria as Categoria)) errores.categoria = 'Elegí una categoría.';
  if (!UNIDADES.some((u) => u.id === d.unidad)) errores.unidad = 'Elegí la unidad de cobro.';
  if (!ESTADOS.some((e) => e.id === d.estado)) errores.estado = 'Elegí un estado.';

  const precio = typeof d.precio === 'number' ? d.precio : Number.NaN;
  if (!Number.isFinite(precio) || precio <= 0) errores.precio = 'El precio tiene que ser mayor que cero.';
  else if (precio > 100_000_000) errores.precio = 'El precio es demasiado alto.';
  else if (redondear(precio) !== precio) errores.precio = 'Usá como mucho dos decimales.';

  const minimo = typeof d.minimo === 'number' ? d.minimo : Number.NaN;
  if (!Number.isInteger(minimo) || minimo < 1 || minimo > 24)
    errores.minimo = 'El mínimo tiene que ser un número entero entre 1 y 24.';

  const descripcion = typeof d.descripcion === 'string' ? d.descripcion.trim() : '';
  if (descripcion.length > 600) errores.descripcion = 'La descripción no puede pasar de 600 caracteres.';

  if (Object.keys(errores).length) return { ok: false, errores };
  return {
    ok: true,
    datos: {
      nombre,
      categoria: d.categoria as Categoria,
      descripcion,
      unidad: d.unidad as Unidad,
      precio,
      minimo,
      estado: d.estado as EstadoServicio,
    },
  };
}

// ---------- Cálculos derivados ----------

/** Simulador: precio base × cantidad, nunca por debajo del mínimo contratable. Referencia interna, no cotización. */
export function simular(s: Pick<Servicio, 'precio' | 'minimo' | 'unidad'>, cantidad: number) {
  const pedida = Number.isFinite(cantidad) ? Math.floor(cantidad) : 0;
  const aplicada = Math.max(s.minimo, pedida);
  const u = unidad(s.unidad);
  return {
    pedida,
    aplicada,
    ajustada: aplicada !== pedida,
    total: redondear(s.precio * aplicada),
    aviso:
      aplicada !== pedida
        ? `El mínimo contratable es ${s.minimo} ${s.minimo === 1 ? u.singular : u.plural}.`
        : null,
  };
}

/** Suma líneas sin mezclar unidades: cada unidad es su propia base de cálculo. */
export function calcularPorBases(lineas: { unidad: Unidad; cantidad: number; precio: number }[]) {
  const bases = new Map<Unidad, { unidad: Unidad; cantidad: number; subtotal: number }>();
  for (const l of lineas) {
    const b = bases.get(l.unidad) ?? { unidad: l.unidad, cantidad: 0, subtotal: 0 };
    b.cantidad += l.cantidad;
    b.subtotal = redondear(b.subtotal + l.cantidad * l.precio);
    bases.set(l.unidad, b);
  }
  const lista = [...bases.values()];
  return { bases: lista, total: redondear(lista.reduce((t, b) => t + b.subtotal, 0)) };
}

export const activos = (servicios: Servicio[]) => servicios.filter((s) => !s.archivado);

/** Contadores del panel, siempre calculados desde los servicios (nunca guardados aparte). */
export function metricas(servicios: Servicio[]) {
  const vivos = activos(servicios);
  const publicados = vivos.filter((s) => s.estado === 'publicado');
  return {
    activos: vivos.length,
    publicados: publicados.length,
    borrador: vivos.filter((s) => s.estado === 'borrador').length,
    pausados: vivos.filter((s) => s.estado === 'pausado').length,
    archivados: servicios.length - vivos.length,
    /** null cuando no hay publicados: la pantalla muestra «Sin servicios publicados», nunca 0. */
    promedioPublicados: publicados.length
      ? redondear(publicados.reduce((t, s) => t + s.precio, 0) / publicados.length)
      : null,
    porCategoria: CATEGORIAS.map((c) => {
      const deC = vivos.filter((s) => s.categoria === c);
      const pub = deC.filter((s) => s.estado === 'publicado');
      return {
        categoria: c,
        total: deC.length,
        publicados: pub.length,
        promedio: pub.length ? redondear(pub.reduce((t, s) => t + s.precio, 0) / pub.length) : null,
      };
    }),
  };
}

export function filtrarServicios(
  servicios: Servicio[],
  f: { texto?: string; estado?: EstadoServicio | ''; categoria?: Categoria | ''; incluirArchivados?: boolean },
) {
  const t = normalizar(f.texto ?? '');
  return servicios.filter(
    (s) =>
      (f.incluirArchivados || !s.archivado) &&
      (!f.estado || s.estado === f.estado) &&
      (!f.categoria || s.categoria === f.categoria) &&
      (!t || normalizar(`${s.nombre} ${s.descripcion}`).includes(t)),
  );
}

/** Filtro del historial por registro y período (límites inclusivos, en la zona configurada). */
export function filtrarEventos(
  eventos: Evento[],
  f: { entidadId?: string; desde?: string; hasta?: string },
  zona = ZONA_HORARIA,
) {
  return eventos.filter((e) => {
    // una propuesta también aparece al consultar su servicio
    if (f.entidadId && e.entidadId !== f.entidadId && e.propuestaId !== f.entidadId && e.despues?.id !== f.entidadId)
      return false;
    const dia = diaEnZona(e.instante, zona);
    if (f.desde && dia < f.desde) return false;
    if (f.hasta && dia > f.hasta) return false;
    return true;
  });
}

const celdaCsv = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function csvServicios(servicios: Servicio[]) {
  const cab = ['id', 'nombre', 'categoria', 'unidad', 'precio', 'minimo', 'estado', 'archivado', 'version'];
  const filas = servicios.map((s) =>
    [s.id, s.nombre, s.categoria, s.unidad, s.precio, s.minimo, nombreEstado(s.estado), s.archivado ? 'sí' : 'no', s.version]
      .map(celdaCsv)
      .join(','),
  );
  return [cab.join(','), ...filas].join('\n');
}

export function csvEventos(eventos: Evento[]) {
  const cab = ['evento', 'comando', 'fecha', 'perfil', 'actor', 'tipo', 'registro', 'version_anterior', 'version_nueva', 'motivo', 'efecto'];
  const filas = eventos.map((e) =>
    [e.id, e.comandoId, e.instante, e.actor.perfil, e.actor.nombre, e.tipo, e.entidadId, e.versionAnterior, e.versionNueva, e.motivo, e.efecto]
      .map(celdaCsv)
      .join(','),
  );
  return [cab.join(','), ...filas].join('\n');
}

// ---------- Ejecución de comandos ----------

const rechazo = (codigo: Rechazo['codigo'], mensaje: string, errores?: Record<string, string>): Rechazo => ({
  ok: false,
  codigo,
  mensaje,
  errores,
});

function describirCambios(antes: Servicio, despues: Servicio) {
  const partes: string[] = [];
  if (antes.nombre !== despues.nombre) partes.push(`Nombre «${antes.nombre}» → «${despues.nombre}»`);
  if (antes.categoria !== despues.categoria) partes.push(`Categoría ${antes.categoria} → ${despues.categoria}`);
  if (antes.unidad !== despues.unidad) partes.push(`Unidad ${antes.unidad} → ${despues.unidad}`);
  if (antes.precio !== despues.precio) partes.push(`Precio ${dinero(antes.precio)} → ${dinero(despues.precio)}`);
  if (antes.minimo !== despues.minimo) partes.push(`Mínimo ${antes.minimo} → ${despues.minimo}`);
  if (antes.estado !== despues.estado)
    partes.push(`Estado ${nombreEstado(antes.estado)} → ${nombreEstado(despues.estado)}`);
  if (antes.descripcion !== despues.descripcion) partes.push('Descripción actualizada');
  if (antes.archivado !== despues.archivado) partes.push(despues.archivado ? 'Archivado' : 'Reactivado');
  return partes.join('; ');
}

interface Borrador {
  servicios: Servicio[];
  propuestas: Propuesta[];
  cierres: Cierre[];
  eventos: Evento[];
}

function nuevoEvento(
  b: Borrador,
  cmd: Comando,
  e: Pick<Evento, 'tipo' | 'entidad' | 'entidadId' | 'efecto'> & Partial<Evento>,
): Evento {
  const ev: Evento = {
    id: siguienteId('evt-', b.eventos.map((x) => x.id), 4),
    comandoId: cmd.id,
    instante: cmd.instante,
    actor: cmd.actor,
    motivo: null,
    versionAnterior: null,
    versionNueva: null,
    antes: null,
    despues: null,
    propuestaId: null,
    ...e,
  };
  b.eventos.push(ev);
  return ev;
}

function altaServicio(b: Borrador, cmd: Comando, d: DatosServicio, tipo: TipoEvento, extra?: string) {
  const s: Servicio = {
    id: siguienteId('srv-', b.servicios.map((x) => x.id), 3),
    ...d,
    archivado: false,
    version: 1,
    unidadCongelada: d.estado === 'publicado',
    creadoEn: cmd.instante,
    actualizadoEn: cmd.instante,
  };
  b.servicios.push(s);
  nuevoEvento(b, cmd, {
    tipo,
    entidad: 'servicio',
    entidadId: s.id,
    versionNueva: 1,
    despues: s,
    efecto: `${extra ?? 'Alta'}: ${nombreEstado(s.estado)}, ${dinero(s.precio)} por ${unidad(s.unidad).singular}, mínimo ${s.minimo}`,
  });
  return s;
}

function reemplazarServicio(
  b: Borrador,
  cmd: Comando,
  antes: Servicio,
  cambios: Partial<Servicio>,
  tipo: TipoEvento,
  motivo: string | null,
  propuestaId: string | null = null,
) {
  const despues: Servicio = {
    ...antes,
    ...cambios,
    version: antes.version + 1,
    actualizadoEn: cmd.instante,
  };
  if (despues.estado === 'publicado') despues.unidadCongelada = true;
  b.servicios = b.servicios.map((s) => (s.id === antes.id ? despues : s));
  return nuevoEvento(b, cmd, {
    tipo,
    entidad: 'servicio',
    entidadId: antes.id,
    versionAnterior: antes.version,
    versionNueva: despues.version,
    antes,
    despues,
    motivo,
    propuestaId,
    efecto: describirCambios(antes, despues),
  });
}

const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

function conflicto(s: Servicio, esperada: number | null) {
  if (esperada === s.version) return null;
  return rechazo(
    'CONFLICTO',
    `«${s.nombre}» cambió mientras lo tenías abierto (está en la versión ${s.version} y vos tenías la ${esperada ?? 'ninguna'}). No se guardó nada: actualizá los datos y volvé a revisar.`,
  );
}

function aplicar(estado: EstadoApp, cmd: Comando, b: Borrador): Rechazo | { mensaje: string; entidadId: string } {
  const d = cmd.datos;
  const buscar = (id: string) => b.servicios.find((s) => s.id === id);

  switch (cmd.tipo) {
    case 'IMPORTAR_CATALOGO': {
      if (b.servicios.length) return rechazo('ESTADO_INVALIDO', 'El catálogo ya tiene servicios: no se puede importar encima.');
      const lista = Array.isArray(d.servicios) ? d.servicios : [];
      if (!lista.length) return rechazo('VALIDACION', 'No hay servicios para importar.');
      for (const item of lista) {
        const v = validarDatosServicio(item as Record<string, unknown>, b.servicios, null);
        if (!v.ok) return rechazo('VALIDACION', `Un servicio del lote no es válido: ${Object.values(v.errores)[0]}`, v.errores);
        altaServicio(b, cmd, v.datos, 'alta', 'Alta por importación');
      }
      return { mensaje: `Se importaron ${lista.length} servicios.`, entidadId: 'catalogo' };
    }

    case 'CREAR_SERVICIO': {
      const v = validarDatosServicio(d, b.servicios, null);
      if (!v.ok) return rechazo('VALIDACION', 'Revisá los campos marcados.', v.errores);
      const s = altaServicio(b, cmd, v.datos, 'alta');
      return { mensaje: `Guardaste «${s.nombre}».`, entidadId: s.id };
    }

    case 'EDITAR_SERVICIO': {
      const s = buscar(cmd.entidad);
      if (!s) return rechazo('NO_ENCONTRADO', 'Ese servicio no existe.');
      if (s.archivado) return rechazo('ESTADO_INVALIDO', 'Ese servicio está archivado: no se puede editar.');
      const c = conflicto(s, cmd.revisionEsperada);
      if (c) return c;
      const v = validarDatosServicio(d, b.servicios, s.id);
      if (!v.ok) return rechazo('VALIDACION', 'Revisá los campos marcados.', v.errores);
      if (s.unidadCongelada && v.datos.unidad !== s.unidad)
        return rechazo(
          'VALIDACION',
          `La unidad quedó congelada en «por ${unidad(s.unidad).singular}» cuando se publicó. Para cobrar por otra unidad, creá un servicio nuevo.`,
          { unidad: 'La unidad de este servicio está congelada.' },
        );
      const iguales = (Object.keys(v.datos) as (keyof DatosServicio)[]).every((k) => v.datos[k] === s[k]);
      if (iguales) return rechazo('SIN_CAMBIOS', 'No cambiaste nada.');
      const soloEstado = (Object.keys(v.datos) as (keyof DatosServicio)[]).every(
        (k) => k === 'estado' || v.datos[k] === s[k],
      );
      reemplazarServicio(b, cmd, s, v.datos, soloEstado ? 'cambio_estado' : 'edicion', texto(d.motivo) || null);
      return { mensaje: `Guardaste los cambios de «${v.datos.nombre}».`, entidadId: s.id };
    }

    case 'DUPLICAR_SERVICIO': {
      const s = buscar(cmd.entidad);
      if (!s) return rechazo('NO_ENCONTRADO', 'Ese servicio no existe.');
      const usados = new Set(activos(b.servicios).map((x) => normalizar(x.nombre)));
      let nombre = `${s.nombre} (copia)`;
      for (let n = 2; usados.has(normalizar(nombre)); n++) nombre = `${s.nombre} ${n} (copia)`;
      const copia = altaServicio(
        b,
        cmd,
        { nombre, categoria: s.categoria, descripcion: s.descripcion, unidad: s.unidad, precio: s.precio, minimo: s.minimo, estado: 'borrador' },
        'duplicado',
        `Copia de ${s.id}`,
      );
      return { mensaje: `Creaste «${copia.nombre}» en Borrador.`, entidadId: copia.id };
    }

    case 'ARCHIVAR_SERVICIO': {
      const s = buscar(cmd.entidad);
      if (!s) return rechazo('NO_ENCONTRADO', 'Ese servicio no existe.');
      if (s.archivado) return rechazo('ESTADO_INVALIDO', 'Ese servicio ya está archivado.');
      const c = conflicto(s, cmd.revisionEsperada);
      if (c) return c;
      reemplazarServicio(b, cmd, s, { archivado: true }, 'archivo', texto(d.motivo) || null);
      return { mensaje: `Archivaste «${s.nombre}».`, entidadId: s.id };
    }

    case 'CREAR_PROPUESTA': {
      const s = buscar(cmd.entidad);
      if (!s) return rechazo('NO_ENCONTRADO', 'Ese servicio no existe.');
      if (s.archivado) return rechazo('ESTADO_INVALIDO', 'No se pueden proponer cambios sobre un servicio archivado.');
      const c = conflicto(s, cmd.revisionEsperada);
      if (c) return c;
      const motivo = texto(d.motivo);
      const errores: Record<string, string> = {};
      if (motivo.length < 5) errores.motivo = 'Contá en pocas palabras por qué proponés el cambio.';
      const crudo = (d.cambios ?? {}) as Record<string, unknown>;
      const cambios: CambiosPropuesta = {};
      if (crudo.precio !== undefined) cambios.precio = crudo.precio as number;
      if (crudo.minimo !== undefined) cambios.minimo = crudo.minimo as number;
      if (crudo.estado !== undefined) cambios.estado = crudo.estado as EstadoServicio;
      if (crudo.descripcion !== undefined) cambios.descripcion = crudo.descripcion as string;
      const v = validarDatosServicio({ ...s, ...cambios }, b.servicios, s.id);
      if (!v.ok) Object.assign(errores, v.errores);
      if (Object.keys(errores).length) return rechazo('VALIDACION', 'Revisá los campos marcados.', errores);
      for (const k of Object.keys(cambios) as (keyof CambiosPropuesta)[])
        if (cambios[k] === s[k]) delete cambios[k];
      if (!Object.keys(cambios).length) return rechazo('SIN_CAMBIOS', 'La propuesta no cambia nada del servicio.');
      const p: Propuesta = {
        id: siguienteId('prp-', b.propuestas.map((x) => x.id), 3),
        servicioId: s.id,
        versionPartida: s.version,
        cambios,
        motivo,
        creadoPor: cmd.actor,
        creadoEn: cmd.instante,
        estado: 'pendiente',
        decididoPor: null,
        decididoEn: null,
        motivoDecision: null,
        eventoAjusteId: null,
      };
      b.propuestas.push(p);
      nuevoEvento(b, cmd, {
        tipo: 'propuesta_creada',
        entidad: 'propuesta',
        entidadId: p.id,
        motivo,
        despues: s,
        efecto: `Propuesta sobre ${s.id} (versión ${s.version}). Sin movimiento en el catálogo.`,
      });
      return { mensaje: 'Tu propuesta quedó pendiente de revisión.', entidadId: p.id };
    }

    case 'DECIDIR_PROPUESTA': {
      const p = b.propuestas.find((x) => x.id === cmd.entidad);
      if (!p) return rechazo('NO_ENCONTRADO', 'Esa propuesta no existe.');
      if (p.estado !== 'pendiente') return rechazo('ESTADO_INVALIDO', 'Esa propuesta ya fue decidida.');
      if (p.creadoPor.id === cmd.actor.id)
        return rechazo('MISMO_CREADOR', 'No podés decidir una propuesta que creaste vos. Tiene que revisarla otra persona.');
      const decision = d.decision;
      const motivo = texto(d.motivo);
      if (decision !== 'aprobar' && decision !== 'rechazar')
        return rechazo('VALIDACION', 'Elegí aprobar o rechazar.');
      if (decision === 'rechazar' && motivo.length < 5)
        return rechazo('VALIDACION', 'Para rechazar, contá el motivo.', { motivo: 'Contá el motivo del rechazo.' });
      const s = buscar(p.servicioId);
      if (!s) return rechazo('NO_ENCONTRADO', 'El servicio de la propuesta no existe.');
      let eventoAjusteId: string | null = null;
      if (decision === 'aprobar') {
        if (s.archivado) return rechazo('ESTADO_INVALIDO', 'El servicio fue archivado: rechazá la propuesta.');
        if (s.version !== p.versionPartida)
          return rechazo(
            'CONFLICTO',
            `El servicio cambió desde que se hizo la propuesta (versión ${p.versionPartida} → ${s.version}). Rechazala y pedí una nueva sobre los datos actuales.`,
          );
        const v = validarDatosServicio({ ...s, ...p.cambios }, b.servicios, s.id);
        if (!v.ok) return rechazo('VALIDACION', Object.values(v.errores)[0], v.errores);
        eventoAjusteId = reemplazarServicio(b, cmd, s, p.cambios, 'correccion', p.motivo, p.id).id;
      }
      const decidida: Propuesta = {
        ...p,
        estado: decision === 'aprobar' ? 'aprobada' : 'rechazada',
        decididoPor: cmd.actor,
        decididoEn: cmd.instante,
        motivoDecision: motivo || null,
        eventoAjusteId,
      };
      b.propuestas = b.propuestas.map((x) => (x.id === p.id ? decidida : x));
      nuevoEvento(b, cmd, {
        tipo: decision === 'aprobar' ? 'propuesta_aprobada' : 'propuesta_rechazada',
        entidad: 'propuesta',
        entidadId: p.id,
        motivo: motivo || null,
        despues: buscar(p.servicioId) ?? null,
        efecto:
          decision === 'aprobar'
            ? `Aprobada: se aplicó el ajuste ${eventoAjusteId} sobre ${s.id}`
            : 'Rechazada: el catálogo no cambia',
      });
      return {
        mensaje: decision === 'aprobar' ? 'Aprobaste la propuesta y se aplicó el ajuste.' : 'Rechazaste la propuesta.',
        entidadId: p.id,
      };
    }

    case 'CREAR_CIERRE': {
      const nombre = texto(d.nombre);
      if (nombre.length < 3) return rechazo('VALIDACION', 'Poné un nombre al cierre.', { nombre: 'Poné un nombre al cierre.' });
      const pub = activos(b.servicios).filter((s) => s.estado === 'publicado');
      if (!pub.length) return rechazo('ESTADO_INVALIDO', 'No hay servicios publicados para cerrar.');
      const cierre: Cierre = {
        id: siguienteId('cie-', b.cierres.map((x) => x.id), 3),
        nombre,
        instante: cmd.instante,
        creadoPor: cmd.actor,
        lineas: pub.map((s) => ({ servicioId: s.id, nombre: s.nombre, categoria: s.categoria, unidad: s.unidad, precio: s.precio, minimo: s.minimo })),
      };
      b.cierres.push(cierre);
      nuevoEvento(b, cmd, {
        tipo: 'cierre',
        entidad: 'cierre',
        entidadId: cierre.id,
        efecto: `Precios congelados de ${pub.length} servicios publicados`,
      });
      return { mensaje: `Cerraste «${nombre}» con ${pub.length} servicios.`, entidadId: cierre.id };
    }
  }
  return rechazo('VALIDACION', 'Comando desconocido.');
}

/**
 * Aplica un comando. Mismo id y mismos datos: devuelve el resultado guardado sin otro efecto. Mismo id con otros
 * datos: rechazo sin cambios. Nunca modifica `estado`.
 */
export function ejecutar(estado: EstadoApp, cmd: Comando): Respuesta {
  const huella = huellaDe(cmd);
  const previo = estado.comandos.find((c) => c.id === cmd.id);
  if (previo) {
    if (previo.huella === huella && previo.estado === 'aplicado' && previo.resultado)
      return { ok: true, estado, resultado: previo.resultado, repetido: true };
    return rechazo('ID_REUTILIZADO', `El id de operación ${cmd.id} ya se usó con otros datos. No se cambió nada.`);
  }
  if (!PERMISOS[cmd.tipo]?.includes(cmd.actor.perfil))
    return rechazo('SIN_PERMISO', `El perfil ${cmd.actor.perfil} no puede hacer esta acción (${cmd.tipo}).`);

  const b: Borrador = {
    servicios: [...estado.servicios],
    propuestas: [...estado.propuestas],
    cierres: [...estado.cierres],
    eventos: [...estado.eventos],
  };
  const r = aplicar(estado, cmd, b);
  if ('ok' in r) return r;

  const revision = estado.revision + 1;
  const nuevos = b.eventos.slice(estado.eventos.length).map((e) => e.id);
  const registrado: ComandoRegistrado = {
    ...cmd,
    estado: 'aplicado',
    huella,
    revisionResultante: revision,
    resultado: r,
    motivoRechazo: null,
    eventos: nuevos,
  };
  return {
    ok: true,
    repetido: false,
    resultado: r,
    estado: { ...estado, revision, ...b, comandos: [...estado.comandos, registrado] },
  };
}

// ---------- Conciliación ----------

/** Reconstruye los servicios solo desde los eventos (última foto `despues` de cada uno). */
export function reconstruirServicios(eventos: Evento[]) {
  const m = new Map<string, Servicio>();
  for (const e of eventos) if (e.entidad === 'servicio' && e.despues) m.set(e.entidadId, e.despues);
  return m;
}

export interface FilaControl {
  control: string;
  registrado: string;
  calculado: string;
  ok: boolean;
  detalle?: string;
}

export function conciliar(estado: EstadoApp) {
  const filas: FilaControl[] = [];
  const diferencias: string[] = [];
  const rec = reconstruirServicios(estado.eventos);
  const sinOrigen = estado.servicios.filter((s) => !rec.has(s.id));
  // Los servicios sin eventos (copias migradas de v1) entran tal cual: es una diferencia documentada, no un cero.
  const reconstruidos = estado.servicios.map((s) => rec.get(s.id) ?? s);
  for (const id of rec.keys())
    if (!estado.servicios.some((s) => s.id === id)) diferencias.push(`El evento de ${id} apunta a un servicio que no está en la ficha.`);
  if (sinOrigen.length)
    diferencias.push(
      `${sinOrigen.length} servicio(s) no tienen eventos de origen (vienen de una copia v1 migrada): ${sinOrigen.map((s) => s.id).join(', ')}. Se toman de la ficha.`,
    );

  const campos: (keyof Servicio)[] = ['nombre', 'categoria', 'unidad', 'precio', 'minimo', 'estado', 'archivado', 'version'];
  for (const s of estado.servicios) {
    const r = rec.get(s.id);
    if (!r) continue;
    for (const k of campos)
      if (r[k] !== s[k]) diferencias.push(`${s.id}: ${k} en la ficha es «${String(s[k])}» y según eventos «${String(r[k])}».`);
  }

  const mF = metricas(estado.servicios);
  const mE = metricas(reconstruidos);
  const fila = (control: string, a: number | null, b: number | null, fmt = (n: number | null) => (n === null ? 'Sin datos' : String(n))) =>
    filas.push({ control, registrado: fmt(a), calculado: fmt(b), ok: a === b });
  fila('Servicios activos', mF.activos, mE.activos);
  fila('Publicados', mF.publicados, mE.publicados);
  fila('En borrador', mF.borrador, mE.borrador);
  fila('Pausados', mF.pausados, mE.pausados);
  fila('Archivados', mF.archivados, mE.archivados);
  fila('Precio promedio publicados', mF.promedioPublicados, mE.promedioPublicados, (n) => (n === null ? 'Sin servicios publicados' : dinero(n)));

  const aplicados = estado.comandos.filter((c) => c.estado === 'aplicado');
  fila('Revisión del tarifario', estado.revision, estado.origen.revisionInicial + aplicados.length);

  const idsEventos = new Set(estado.eventos.map((e) => e.id));
  const huerfanos = estado.eventos.filter((e) => !aplicados.some((c) => c.id === e.comandoId));
  const faltantes = aplicados.flatMap((c) => c.eventos.filter((id) => !idsEventos.has(id)));
  const rechazadosConEvento = estado.comandos.filter((c) => c.estado === 'rechazado' && c.eventos.length);
  filas.push({
    control: 'Eventos con comando aplicado',
    registrado: String(estado.eventos.length),
    calculado: String(estado.eventos.length - huerfanos.length),
    ok: !huerfanos.length && !faltantes.length && !rechazadosConEvento.length,
    detalle: rechazadosConEvento.length ? 'Hay comandos rechazados con eventos.' : undefined,
  });
  if (huerfanos.length) diferencias.push(`Eventos sin comando aplicado: ${huerfanos.map((e) => e.id).join(', ')}.`);
  if (faltantes.length) diferencias.push(`Comandos que citan eventos inexistentes: ${faltantes.join(', ')}.`);

  const aprobadas = estado.propuestas.filter((p) => p.estado === 'aprobada');
  const conAjuste = aprobadas.filter((p) =>
    estado.eventos.some((e) => e.id === p.eventoAjusteId && e.tipo === 'correccion' && e.propuestaId === p.id),
  );
  fila('Propuestas aprobadas con ajuste vinculado', aprobadas.length, conAjuste.length);

  return { filas, diferencias, cuadra: filas.every((f) => f.ok) && diferencias.filter((d) => !d.includes('copia v1')).length === 0 };
}

// ---------- Copias: validación, migración y restauración ----------

export type ResultadoCopia = { ok: true; estado: EstadoApp; migrada: boolean } | { ok: false; errores: string[] };

const esObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function validarServicioCrudo(s: unknown, i: number, errores: string[]) {
  if (!esObj(s)) return errores.push(`servicios[${i}] no es un objeto.`);
  if (typeof s.id !== 'string' || !s.id) errores.push(`servicios[${i}] no tiene id.`);
  if (typeof s.nombre !== 'string') errores.push(`servicios[${i}] no tiene nombre.`);
  if (!CATEGORIAS.includes(s.categoria as Categoria)) errores.push(`servicios[${i}] tiene una categoría desconocida.`);
  if (!UNIDADES.some((u) => u.id === s.unidad)) errores.push(`servicios[${i}] tiene una unidad desconocida.`);
  if (!ESTADOS.some((e) => e.id === s.estado)) errores.push(`servicios[${i}] tiene un estado desconocido.`);
  if (typeof s.precio !== 'number' || !(s.precio > 0)) errores.push(`servicios[${i}] tiene un precio inválido.`);
  if (typeof s.minimo !== 'number' || !Number.isInteger(s.minimo) || s.minimo < 1 || s.minimo > 24)
    errores.push(`servicios[${i}] tiene un mínimo inválido.`);
}

function repetidos(ids: string[]) {
  return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
}

/** v1 = solo servicios. v2 agrega revisión 1, eventos y comandos vacíos, conservando ids y cantidades. */
export function migrarV1(c: Record<string, unknown>, ahora: string): EstadoApp {
  const servicios = (c.servicios as Record<string, unknown>[]).map((s) => ({
    id: s.id as string,
    nombre: s.nombre as string,
    categoria: s.categoria as Categoria,
    descripcion: (s.descripcion as string) ?? '',
    unidad: s.unidad as Unidad,
    precio: s.precio as number,
    minimo: s.minimo as number,
    estado: s.estado as EstadoServicio,
    archivado: s.archivado === true,
    version: typeof s.version === 'number' ? s.version : 1,
    unidadCongelada: s.estado === 'publicado',
    creadoEn: (s.creadoEn as string) ?? ahora,
    actualizadoEn: (s.actualizadoEn as string) ?? ahora,
  }));
  return {
    schemaVersion: 2,
    revision: 1,
    origen: { tipo: 'migracion_v1', revisionInicial: 1 },
    servicios,
    propuestas: [],
    cierres: [],
    eventos: [],
    comandos: [],
  };
}

/** Valida una copia completa (y la migra si es v1). Ante cualquier error, rechaza todo: no hay restauración parcial. */
export function validarCopia(crudo: unknown, ahora: string): ResultadoCopia {
  const errores: string[] = [];
  if (!esObj(crudo)) return { ok: false, errores: ['El archivo no es una copia del tarifario.'] };
  if (crudo.schemaVersion !== 1 && crudo.schemaVersion !== 2)
    return { ok: false, errores: [`Formato desconocido (schemaVersion ${String(crudo.schemaVersion)}).`] };
  if (!Array.isArray(crudo.servicios)) return { ok: false, errores: ['La copia no trae la lista de servicios (¿está cortada?).'] };
  crudo.servicios.forEach((s, i) => validarServicioCrudo(s, i, errores));
  if (errores.length) return { ok: false, errores };

  let estado: EstadoApp;
  let migrada = false;
  if (crudo.schemaVersion === 1) {
    estado = migrarV1(crudo, ahora);
    migrada = true;
  } else {
    for (const k of ['propuestas', 'cierres', 'eventos', 'comandos'])
      if (!Array.isArray(crudo[k])) errores.push(`Falta la lista «${k}» (¿la copia está cortada?).`);
    if (typeof crudo.revision !== 'number' || !Number.isInteger(crudo.revision) || crudo.revision < 0)
      errores.push('La revisión no es válida.');
    if (!esObj(crudo.origen) || typeof crudo.origen.revisionInicial !== 'number') errores.push('Falta el origen de la copia.');
    if (errores.length) return { ok: false, errores };
    estado = crudo as unknown as EstadoApp;
    for (const [k, lista] of Object.entries({ eventos: estado.eventos, comandos: estado.comandos, propuestas: estado.propuestas, cierres: estado.cierres }))
      (lista as unknown[]).forEach((x, i) => {
        if (!esObj(x) || typeof x.id !== 'string') errores.push(`${k}[${i}] no tiene id.`);
      });
    if (errores.length) return { ok: false, errores };
  }

  // ids repetidos
  for (const [k, lista] of Object.entries({
    servicios: estado.servicios,
    propuestas: estado.propuestas,
    cierres: estado.cierres,
    eventos: estado.eventos,
    comandos: estado.comandos,
  })) {
    const r = repetidos((lista as { id: string }[]).map((x) => x.id));
    if (r.length) errores.push(`Hay ids repetidos en ${k}: ${r.join(', ')}.`);
  }

  // referencias
  const srv = new Set(estado.servicios.map((s) => s.id));
  const prp = new Set(estado.propuestas.map((p) => p.id));
  const cie = new Set(estado.cierres.map((c) => c.id));
  const cmd = new Set(estado.comandos.map((c) => c.id));
  const evt = new Set(estado.eventos.map((e) => e.id));
  for (const e of estado.eventos) {
    if (!cmd.has(e.comandoId)) errores.push(`El evento ${e.id} cita el comando ${e.comandoId}, que no existe.`);
    const destino = e.entidad === 'servicio' ? srv : e.entidad === 'propuesta' ? prp : cie;
    if (!destino.has(e.entidadId)) errores.push(`El evento ${e.id} apunta a ${e.entidadId}, que no existe.`);
    if (e.propuestaId && !prp.has(e.propuestaId)) errores.push(`El evento ${e.id} cita la propuesta ${e.propuestaId}, que no existe.`);
  }
  for (const c of estado.comandos)
    for (const id of c.eventos ?? []) if (!evt.has(id)) errores.push(`El comando ${c.id} cita el evento ${id}, que no existe.`);
  for (const p of estado.propuestas) {
    if (!srv.has(p.servicioId)) errores.push(`La propuesta ${p.id} apunta al servicio ${p.servicioId}, que no existe.`);
    if (p.eventoAjusteId && !evt.has(p.eventoAjusteId)) errores.push(`La propuesta ${p.id} cita el evento ${p.eventoAjusteId}, que no existe.`);
  }
  for (const c of estado.cierres)
    for (const l of c.lineas ?? []) if (!srv.has(l.servicioId)) errores.push(`El cierre ${c.id} cita el servicio ${l.servicioId}, que no existe.`);

  if (errores.length) return { ok: false, errores };
  return { ok: true, estado, migrada };
}

export const actorTexto = (a: Actor) => `${a.nombre} (${a.perfil})`;
