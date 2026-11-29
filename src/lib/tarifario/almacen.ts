// Adaptador de guardado: la única pieza que toca localStorage. Se puede forzar un fallo para probar la recuperación.
import { CLAVE_ALMACEN } from './config';
import { ejecutar, validarCopia, type ResultadoCopia } from './motor';
import { crearSemilla } from './semilla';
import type { Comando, EstadoApp, Respuesta } from './tipos';

export interface Adaptador {
  leer(): string | null;
  escribir(texto: string): void;
}

export const adaptadorNavegador: Adaptador = {
  leer: () => localStorage.getItem(CLAVE_ALMACEN),
  escribir: (t) => localStorage.setItem(CLAVE_ALMACEN, t),
};

/** Adaptador en memoria para las pruebas. `fallar` hace que la próxima escritura lance un error. */
export function adaptadorMemoria(inicial: string | null = null) {
  const a = {
    dato: inicial,
    fallar: false,
    escrituras: 0,
    leer: () => a.dato,
    escribir: (t: string) => {
      if (a.fallar) throw new Error('Fallo simulado del guardado');
      a.dato = t;
      a.escrituras++;
    },
  };
  return a;
}

export type Carga =
  | { tipo: 'ok'; estado: EstadoApp; aviso: string | null }
  | { tipo: 'error'; mensaje: string; errores: string[] };

/**
 * Primera visita (la clave no existe): carga la semilla. Una copia guardada, aunque esté vacía, nunca se reemplaza
 * por la semilla; si está dañada se informa y no se toca. Una copia v1 se migra y se valida antes de reemplazarla.
 */
export function cargar(a: Adaptador, ahora: string): Carga {
  const texto = a.leer();
  if (texto === null) {
    const semilla = crearSemilla();
    try {
      a.escribir(JSON.stringify(semilla));
      return { tipo: 'ok', estado: semilla, aviso: null };
    } catch {
      return { tipo: 'ok', estado: semilla, aviso: 'No se pudieron guardar los datos de ejemplo en este navegador.' };
    }
  }
  let crudo: unknown;
  try {
    crudo = JSON.parse(texto);
  } catch {
    return { tipo: 'error', mensaje: 'Los datos guardados están dañados (no se pueden leer).', errores: [] };
  }
  const v = validarCopia(crudo, ahora);
  if (!v.ok) return { tipo: 'error', mensaje: 'Los datos guardados no pasan la validación.', errores: v.errores };
  if (v.migrada) {
    try {
      a.escribir(JSON.stringify(v.estado));
    } catch {
      return { tipo: 'ok', estado: v.estado, aviso: 'Se migró la copia v1 pero no se pudo guardar.' };
    }
    return { tipo: 'ok', estado: v.estado, aviso: 'Se migró una copia v1 al formato actual.' };
  }
  return { tipo: 'ok', estado: v.estado, aviso: null };
}

/**
 * Valida el comando, persiste UNA vez y recién después devuelve éxito. Si la escritura falla, devuelve el mismo
 * estado (nada cambió) para que la pantalla conserve el borrador y el mismo id de operación al reintentar.
 */
export function confirmar(estado: EstadoApp, cmd: Comando, a: Adaptador): { estado: EstadoApp; respuesta: Respuesta } {
  const r = ejecutar(estado, cmd);
  if (!r.ok || r.repetido) return { estado, respuesta: r };
  try {
    a.escribir(JSON.stringify(r.estado));
  } catch (e) {
    console.warn('Fallo del guardado', e);
    return {
      estado,
      respuesta: {
        ok: false,
        codigo: 'FALLO_GUARDADO',
        mensaje: 'No se pudo guardar en este navegador. No se cambió nada y lo que escribiste sigue acá: probá de nuevo.',
      },
    };
  }
  return { estado: r.estado, respuesta: r };
}

/** Lee el texto de una copia y la valida completa, sin escribir nada. */
export function prepararRestauracion(texto: string, ahora: string): ResultadoCopia {
  let crudo: unknown;
  try {
    crudo = JSON.parse(texto);
  } catch {
    return { ok: false, errores: ['El archivo está cortado o no es JSON.'] };
  }
  return validarCopia(crudo, ahora);
}

/** Reemplaza la copia guardada (solo la clave de esta app). Si falla, la anterior queda intacta. */
export function restaurar(estado: EstadoApp, a: Adaptador): { ok: true } | { ok: false; mensaje: string } {
  try {
    a.escribir(JSON.stringify(estado));
    return { ok: true };
  } catch {
    return { ok: false, mensaje: 'No se pudo guardar la copia. Tus datos anteriores siguen intactos.' };
  }
}
