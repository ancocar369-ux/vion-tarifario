'use client';
// Estado de la app en el navegador: carga una vez, confirma comandos con el adaptador de localStorage y avisa a las
// pantallas. También expone `window.tarifario` para invocar el motor sin pasar por botones.
import { useSyncExternalStore } from 'react';

import { adaptadorNavegador, cargar, confirmar, restaurar, type Adaptador, type Carga } from './almacen';
import { ACTORES, CLAVE_ALMACEN, CLAVE_SESION } from './config';
import { crearSemilla } from './semilla';
import type { Comando, EstadoApp, PerfilId, Respuesta, TipoComando } from './tipos';

let carga: Carga | null = null;
let perfil: PerfilId | null | undefined;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());
const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => oyentes.delete(f);
};

/** Para probar la recuperación: la próxima escritura falla una vez (el adaptador lanza un error real). */
export const simulacion = { fallarProximoGuardado: false };

const adaptador: Adaptador = {
  leer: adaptadorNavegador.leer,
  escribir(t) {
    if (simulacion.fallarProximoGuardado) {
      simulacion.fallarProximoGuardado = false;
      avisar();
      throw new Error('Fallo simulado del guardado');
    }
    adaptadorNavegador.escribir(t);
  },
};

function iniciar() {
  if (carga || typeof window === 'undefined') return;
  carga = cargar(adaptador, new Date().toISOString());
  (window as unknown as { tarifario: unknown }).tarifario = {
    estado: () => (carga?.tipo === 'ok' ? carga.estado : null),
    ejecutar: (c: Comando) => enviar(c),
    actores: ACTORES,
  };
}

export function useCarga() {
  return useSyncExternalStore(
    suscribir,
    () => {
      iniciar();
      return carga;
    },
    () => null,
  );
}

export function enviar(cmd: Comando): Respuesta {
  iniciar();
  if (!carga || carga.tipo !== 'ok') return { ok: false, codigo: 'ESTADO_INVALIDO', mensaje: 'Los datos no están cargados.' };
  const r = confirmar(carga.estado, cmd, adaptador);
  if (r.respuesta.ok && !r.respuesta.repetido) {
    carga = { tipo: 'ok', estado: r.estado, aviso: null };
    console.log('Operación confirmada', cmd.tipo, cmd.id);
    avisar();
  }
  return r.respuesta;
}

export function nuevoIdOperacion() {
  // getRandomValues funciona también fuera de https (randomUUID no)
  const b = crypto.getRandomValues(new Uint8Array(5));
  return `cmd-${Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')}`;
}

export function comando(
  id: string,
  tipo: TipoComando,
  entidad: string,
  revisionEsperada: number | null,
  datos: Record<string, unknown>,
): Comando {
  return { id, tipo, entidad, revisionEsperada, datos, actor: ACTORES[perfil ?? 'auditor'], instante: new Date().toISOString() };
}

export function restaurarCopia(estado: EstadoApp) {
  const r = restaurar({ ...estado }, adaptador);
  if (r.ok) {
    carga = { tipo: 'ok', estado, aviso: null };
    avisar();
  }
  return r;
}

/** Vuelve a los datos de ejemplo (solo toca la clave de esta app). */
export function reiniciarConSemilla() {
  return restaurarCopia(crearSemilla());
}

export const claveAlmacen = CLAVE_ALMACEN;

// ---------- Perfil de demo (no es autenticación) ----------

function leerPerfil() {
  if (perfil === undefined && typeof window !== 'undefined')
    perfil = (sessionStorage.getItem(CLAVE_SESION) as PerfilId | null) ?? null;
  return perfil ?? null;
}

export function usePerfil() {
  return useSyncExternalStore(suscribir, leerPerfil, () => undefined);
}

export function entrar(p: PerfilId) {
  sessionStorage.setItem(CLAVE_SESION, p);
  perfil = p;
  avisar();
}

export function salir() {
  sessionStorage.removeItem(CLAVE_SESION);
  perfil = null;
  avisar();
}
