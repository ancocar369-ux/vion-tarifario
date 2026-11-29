import type { Actor, Categoria, EstadoServicio, PerfilId, TipoComando, Unidad } from './tipos';

/**
 * Clave de entrada a la demo. Está escrita en el código a propósito: NO es autenticación real, cualquiera que lea el
 * código la ve. Para cambiarla, editá este valor.
 */
export const CLAVE_PANEL = 'vion2026';

/** Clave propia de la app en localStorage: restaurar y reiniciar solo tocan esta. */
export const CLAVE_ALMACEN = 'vion-tarifario';
export const CLAVE_SESION = 'vion-tarifario:sesion';

export const ZONA_HORARIA = 'America/Mexico_City';

export const CATEGORIAS: Categoria[] = [
  'Streaming',
  'Circuito cerrado',
  'Producción de contenido',
  'Exteriores',
  'Renta',
];

export const UNIDADES: { id: Unidad; singular: string; plural: string }[] = [
  { id: 'evento', singular: 'evento', plural: 'eventos' },
  { id: 'hora', singular: 'hora', plural: 'horas' },
  { id: 'jornada', singular: 'jornada', plural: 'jornadas' },
];

export const ESTADOS: { id: EstadoServicio; nombre: string }[] = [
  { id: 'borrador', nombre: 'Borrador' },
  { id: 'publicado', nombre: 'Publicado' },
  { id: 'pausado', nombre: 'Pausado' },
];

export const PERFILES: { id: PerfilId; nombre: string; detalle: string }[] = [
  { id: 'operacion', nombre: 'Operación', detalle: 'Carga y edita servicios, propone cambios.' },
  { id: 'revisor', nombre: 'Revisor', detalle: 'Decide propuestas y hace cierres de tarifario.' },
  { id: 'auditor', nombre: 'Auditor', detalle: 'Consulta conciliación e historial. No cambia datos.' },
];

/** Actores sintéticos de la demo (uno por perfil). */
export const ACTORES: Record<PerfilId, Actor> = {
  operacion: { id: 'act-lucia', nombre: 'Lucía Paredes', perfil: 'operacion' },
  revisor: { id: 'act-martin', nombre: 'Martín Ocampo', perfil: 'revisor' },
  auditor: { id: 'act-sofia', nombre: 'Sofía Llanos', perfil: 'auditor' },
};

/** Qué perfil puede ejecutar cada comando. El motor lo aplica aunque se lo invoque sin pasar por botones. */
export const PERMISOS: Record<TipoComando, PerfilId[]> = {
  IMPORTAR_CATALOGO: ['operacion'],
  CREAR_SERVICIO: ['operacion'],
  EDITAR_SERVICIO: ['operacion'],
  DUPLICAR_SERVICIO: ['operacion'],
  ARCHIVAR_SERVICIO: ['operacion'],
  CREAR_PROPUESTA: ['operacion', 'revisor'],
  DECIDIR_PROPUESTA: ['revisor'],
  CREAR_CIERRE: ['revisor'],
};

export const nombreEstado = (e: EstadoServicio) => ESTADOS.find((x) => x.id === e)?.nombre ?? e;
export const nombrePerfil = (p: PerfilId) => PERFILES.find((x) => x.id === p)?.nombre ?? p;
export const unidad = (u: Unidad) => UNIDADES.find((x) => x.id === u)!;
