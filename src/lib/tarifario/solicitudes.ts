// Solicitudes del formulario de contacto: se guardan aparte del tarifario, en este navegador (localStorage).
import { useSyncExternalStore } from 'react';

export const CLAVE_SOLICITUDES = 'vion-solicitudes';

export interface Solicitud {
  id: string;
  creada: string;
  nombre: string;
  contacto: string;
  servicio: string;
  fecha: string;
  mensaje: string;
  atendida: boolean;
}

export type DatosSolicitud = Pick<Solicitud, 'nombre' | 'contacto' | 'servicio' | 'fecha' | 'mensaje'>;

const oyentes = new Set<() => void>();
let cache: { texto: string | null; lista: Solicitud[] } = { texto: null, lista: [] };

function leer(): Solicitud[] {
  const texto = localStorage.getItem(CLAVE_SOLICITUDES);
  if (texto === cache.texto) return cache.lista;
  let lista: Solicitud[] = [];
  try {
    const crudo = texto ? JSON.parse(texto) : [];
    if (Array.isArray(crudo)) lista = crudo;
  } catch {
    lista = [];
  }
  cache = { texto, lista };
  return lista;
}

function escribir(lista: Solicitud[]) {
  localStorage.setItem(CLAVE_SOLICITUDES, JSON.stringify(lista));
  oyentes.forEach((f) => f());
}

function suscribir(f: () => void) {
  oyentes.add(f);
  const alCambiar = (e: StorageEvent) => e.key === CLAVE_SOLICITUDES && f();
  window.addEventListener('storage', alCambiar);
  return () => {
    oyentes.delete(f);
    window.removeEventListener('storage', alCambiar);
  };
}

const VACIA: Solicitud[] = [];
export function useSolicitudes() {
  return useSyncExternalStore(suscribir, leer, () => VACIA);
}

/** Devuelve los errores por campo; vacío si los datos están bien. */
export function validarSolicitud(d: DatosSolicitud): Partial<Record<keyof DatosSolicitud, string>> {
  const e: Partial<Record<keyof DatosSolicitud, string>> = {};
  if (d.nombre.trim().length < 2) e.nombre = 'Escribí tu nombre.';
  if (d.contacto.trim().length < 6) e.contacto = 'Dejanos un correo o un teléfono.';
  if (d.mensaje.trim().length < 10) e.mensaje = 'Contanos un poco más (al menos 10 caracteres).';
  if (d.mensaje.length > 2000) e.mensaje = 'El mensaje es muy largo (máximo 2000 caracteres).';
  return e;
}

export function guardarSolicitud(d: DatosSolicitud) {
  const nueva: Solicitud = {
    id: `sol-${Date.now().toString(36)}`,
    creada: new Date().toISOString(),
    nombre: d.nombre.trim(),
    contacto: d.contacto.trim(),
    servicio: d.servicio,
    fecha: d.fecha,
    mensaje: d.mensaje.trim(),
    atendida: false,
  };
  escribir([nueva, ...leer()]);
}

export function marcarAtendida(id: string, atendida: boolean) {
  escribir(leer().map((s) => (s.id === id ? { ...s, atendida } : s)));
}
