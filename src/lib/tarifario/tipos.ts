// Modelo del tarifario: dato editable (Servicio), instantánea histórica (Evento, Cierre) y registro de comandos.
// Los contadores del panel nunca se guardan: se calculan desde los servicios (ver motor.ts).

export type Unidad = 'evento' | 'hora' | 'jornada';
export type EstadoServicio = 'borrador' | 'publicado' | 'pausado';
export type Categoria = 'Streaming' | 'Circuito cerrado' | 'Producción de contenido' | 'Exteriores' | 'Renta';
export type PerfilId = 'operacion' | 'revisor' | 'auditor';

export interface Actor {
  id: string;
  nombre: string;
  perfil: PerfilId;
}

export interface Servicio {
  id: string;
  nombre: string;
  categoria: Categoria;
  descripcion: string;
  unidad: Unidad;
  precio: number;
  minimo: number;
  estado: EstadoServicio;
  /** Baja lógica: sale de listas y contadores, conserva historial y referencias. */
  archivado: boolean;
  /** Versión del registro: sube con cada cambio confirmado. Es la "revisión esperada" de las ediciones. */
  version: number;
  /** Se congela al publicarse por primera vez: desde ahí no se puede cobrar por otra unidad. */
  unidadCongelada: boolean;
  creadoEn: string;
  actualizadoEn: string;
}

export type DatosServicio = Pick<
  Servicio,
  'nombre' | 'categoria' | 'descripcion' | 'unidad' | 'precio' | 'minimo' | 'estado'
>;

export type CambiosPropuesta = Partial<Pick<Servicio, 'precio' | 'minimo' | 'estado' | 'descripcion'>>;

export interface Propuesta {
  id: string;
  servicioId: string;
  versionPartida: number;
  cambios: CambiosPropuesta;
  motivo: string;
  creadoPor: Actor;
  creadoEn: string;
  estado: 'pendiente' | 'aprobada' | 'rechazada';
  decididoPor: Actor | null;
  decididoEn: string | null;
  motivoDecision: string | null;
  /** Evento de corrección que aplicó la propuesta aprobada. */
  eventoAjusteId: string | null;
}

export interface LineaCierre {
  servicioId: string;
  nombre: string;
  categoria: Categoria;
  unidad: Unidad;
  precio: number;
  minimo: number;
}

/** Foto congelada de los precios publicados en un momento: no cambia aunque cambie el catálogo. */
export interface Cierre {
  id: string;
  nombre: string;
  instante: string;
  creadoPor: Actor;
  lineas: LineaCierre[];
}

export type TipoComando =
  | 'IMPORTAR_CATALOGO'
  | 'CREAR_SERVICIO'
  | 'EDITAR_SERVICIO'
  | 'DUPLICAR_SERVICIO'
  | 'ARCHIVAR_SERVICIO'
  | 'CREAR_PROPUESTA'
  | 'DECIDIR_PROPUESTA'
  | 'CREAR_CIERRE';

export interface Comando {
  id: string;
  tipo: TipoComando;
  /** Id del registro sobre el que actúa ("catalogo" para altas y cierres). */
  entidad: string;
  actor: Actor;
  instante: string;
  /** Versión del registro que la persona tenía en pantalla (null si no aplica). */
  revisionEsperada: number | null;
  datos: Record<string, unknown>;
}

export interface ResultadoComando {
  mensaje: string;
  entidadId: string;
}

export interface ComandoRegistrado extends Comando {
  estado: 'aplicado' | 'rechazado';
  huella: string;
  revisionResultante: number | null;
  resultado: ResultadoComando | null;
  motivoRechazo: string | null;
  eventos: string[];
}

export type TipoEvento =
  | 'alta'
  | 'edicion'
  | 'cambio_estado'
  | 'duplicado'
  | 'archivo'
  | 'propuesta_creada'
  | 'propuesta_aprobada'
  | 'propuesta_rechazada'
  | 'correccion'
  | 'cierre';

export interface Evento {
  id: string;
  comandoId: string;
  tipo: TipoEvento;
  entidad: 'servicio' | 'propuesta' | 'cierre';
  entidadId: string;
  instante: string;
  actor: Actor;
  motivo: string | null;
  versionAnterior: number | null;
  versionNueva: number | null;
  antes: Servicio | null;
  despues: Servicio | null;
  efecto: string;
  propuestaId: string | null;
}

export interface EstadoApp {
  schemaVersion: 2;
  revision: number;
  origen: { tipo: 'semilla' | 'migracion_v1' | 'restauracion'; revisionInicial: number };
  servicios: Servicio[];
  propuestas: Propuesta[];
  cierres: Cierre[];
  eventos: Evento[];
  comandos: ComandoRegistrado[];
}

export type Rechazo = {
  ok: false;
  codigo:
    | 'ID_REUTILIZADO'
    | 'SIN_PERMISO'
    | 'CONFLICTO'
    | 'VALIDACION'
    | 'NO_ENCONTRADO'
    | 'SIN_CAMBIOS'
    | 'MISMO_CREADOR'
    | 'ESTADO_INVALIDO'
    | 'FALLO_GUARDADO';
  mensaje: string;
  errores?: Record<string, string>;
};

export type Respuesta =
  | { ok: true; estado: EstadoApp; resultado: ResultadoComando; repetido: boolean }
  | Rechazo;
