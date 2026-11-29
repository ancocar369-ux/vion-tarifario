'use client';
import { useState, type FormEvent } from 'react';

import { AppPage, Card, button, input } from '@/components/ui';
import { guardarSolicitud, validarSolicitud, type DatosSolicitud } from '@/lib/tarifario/solicitudes';

import { Mensaje } from './comun';

const SERVICIOS = ['Transmisión en vivo', 'Circuito cerrado', 'Rodaje', 'Otro'];
const VACIO: DatosSolicitud = { nombre: '', contacto: '', servicio: SERVICIOS[0], fecha: '', mensaje: '' };

export function Contacto() {
  const [datos, setDatos] = useState<DatosSolicitud>(VACIO);
  const [errores, setErrores] = useState<ReturnType<typeof validarSolicitud>>({});
  const [resultado, setResultado] = useState<'ok' | 'error' | null>(null);

  const campo = (k: keyof DatosSolicitud) => ({
    id: k,
    name: k,
    value: datos[k],
    'aria-invalid': errores[k] ? true : undefined,
    'aria-describedby': errores[k] ? `${k}-error` : undefined,
    className: `${input} ${errores[k] ? 'border-brand' : ''}`,
    onChange: (e: { target: { value: string } }) => setDatos({ ...datos, [k]: e.target.value }),
  });
  const error = (k: keyof DatosSolicitud) =>
    errores[k] && (
      <p className="mt-1 text-sm font-semibold text-red-800" id={`${k}-error`}>
        {errores[k]}
      </p>
    );

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = validarSolicitud(datos);
    setErrores(v);
    if (Object.keys(v).length > 0) {
      setResultado(null);
      return;
    }
    try {
      guardarSolicitud(datos);
      setDatos(VACIO);
      setResultado('ok');
    } catch {
      setResultado('error');
    }
  }

  return (
    <AppPage description="Contanos qué necesitás y te respondemos con una cotización." title="Pedí una cotización">
      <Card className="max-w-2xl">
        {resultado === 'ok' && <Mensaje tipo="ok">¡Gracias! Recibimos tu solicitud.</Mensaje>}
        {resultado === 'error' && <Mensaje tipo="error">No se pudo guardar. Probá de nuevo; lo que escribiste sigue acá.</Mensaje>}
        <form className="mt-4 grid gap-4" noValidate onSubmit={enviar}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium" htmlFor="nombre">Nombre</label>
              <input autoComplete="name" {...campo('nombre')} />
              {error('nombre')}
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="contacto">Correo o teléfono</label>
              <input autoComplete="email" {...campo('contacto')} />
              {error('contacto')}
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="servicio">Servicio</label>
              <select {...campo('servicio')}>
                {SERVICIOS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="fecha">Fecha del evento (opcional)</label>
              <input type="date" {...campo('fecha')} />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="mensaje">Mensaje</label>
            <textarea rows={5} {...campo('mensaje')} />
            {error('mensaje')}
          </div>
          <button className={`${button.primary} min-h-12 sm:justify-self-start`} type="submit">
            Enviar solicitud
          </button>
        </form>
        <p className="mt-6 border-l-4 border-accent bg-white px-4 py-3 text-sm text-ink" role="note">
          Demo: la solicitud se guarda solo en este navegador. No se envía ningún correo.
        </p>
      </Card>
    </AppPage>
  );
}
