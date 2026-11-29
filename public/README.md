# Vion · Tarifario de servicios — Guía rápida

Tarifario interno de Vion Casa Productora: un solo catálogo de servicios de transmisión, circuito cerrado y rodaje,
con precio base, unidad de cobro (evento, hora o jornada), mínimo y estado (Borrador, Publicado, Pausado).

## 1. Cómo arrancar

**Sin instalar nada:** abrí el enlace de la vista previa o de la web publicada en cualquier navegador
(también en el celular).

**En tu computadora:**

1. Instalá Node 22 y npm.
2. En la carpeta del proyecto, corré:

   ```bash
   npm ci
   npm run dev
   ```

3. Abrí http://localhost:3100

**Para entrar:** escribí la clave `vion2026` y elegí un perfil:

| Perfil | Puede |
| --- | --- |
| Operación | Crear, editar, duplicar y archivar servicios; proponer cambios; restaurar copias |
| Revisor | Proponer, aprobar o rechazar propuestas de otros, hacer cierres, restaurar copias |
| Auditor | Solo consultar panel, historial y control, y exportar |

La clave se cambia en `src/lib/tarifario/config.ts` (`CLAVE_PANEL`).

## 2. Qué está simulado

- **La entrada no es seguridad real.** La clave está escrita en el código y la pantalla lo avisa. Los perfiles son
  de demostración: no son usuarios ni permisos reales.
- **No hay servidor ni base de datos compartida.** Todo se guarda en el navegador (`localStorage`, clave
  `vion-tarifario`). Otra persona, otro navegador o una ventana privada ven sus propios datos.
- **Los datos son de ejemplo.** Los 9 servicios y 5 categorías salen del encargo, pero los precios son inventados.
  También vienen de ejemplo 2 propuestas (una pendiente, una rechazada), 1 cierre («Tarifario octubre 2026») y
  el historial que explica el estado inicial. Las personas (Lucía Paredes, Martín Ocampo) son ficticias.
- **El fallo de guardado es simulado.** En **Control → Hacer fallar el próximo guardado** podés comprobar que el
  formulario conserva lo escrito si el guardado falla.
- **Correos: no hay.** Nada manda mails. Las propuestas, los cierres y las decisiones solo se registran en la app
  (estado e historial); nadie recibe aviso. Si quieren avisar a alguien, hay que hacerlo a mano.
- **WhatsApp y otra mensajería: no hay.** No existe ningún botón ni enlace que envíe mensajes. Lo más parecido es
  exportar un CSV o una copia JSON y compartirla por fuera.
- **El formulario de contacto es de demostración.** Cada solicitud queda guardada solo en el navegador donde se
  envió, y la pantalla **Solicitudes** muestra las de ese mismo navegador. No llega ningún correo.
- **Pagos y cobros: no hay.** Los precios son solo de consulta; no se factura ni se cobra nada.
- **Mapas, IA y servicios externos: no hay.** La app no hace ninguna llamada a internet para sus datos.
- **Qué sí se comporta «como si fuera real», pero dentro del navegador:** guardar, duplicar, archivar, aprobar o
  rechazar propuestas, congelar precios en un cierre y el historial. Todo queda en `localStorage` y se pierde si se
  borran los datos del navegador (por eso existe la copia JSON en Control).
- Las horas se muestran en hora de Ciudad de México.

## 3. Cómo reiniciar los datos de ejemplo

**Desde la app (recomendado):**

1. Entrá con cualquier perfil.
2. Andá a **Control**.
3. Tocá **Volver a los datos de ejemplo** y confirmá.

Solo se borra lo de esta app en ese navegador; vuelve todo al estado inicial.

**Desde el navegador (si no podés entrar):** abrí la consola del navegador en la app y escribí

```js
localStorage.removeItem('vion-tarifario'); location.reload();
```

Al recargar, los datos de ejemplo se cargan solos.

**Antes de reiniciar**, si querés guardar lo que hiciste: **Control → Descargar copia**. Después la podés recuperar con
**Control → Validar una copia para restaurar** y **Confirmar restauración**.
