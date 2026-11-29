# Vion · Tarifario de servicios

Tarifario interno de **Vion Casa Productora**: un único catálogo de servicios de transmisión, circuito cerrado y rodaje
con precio base vigente, unidad de cobro (evento, hora o jornada), mínimo contratable y estado (Borrador, Publicado,
Pausado). Demo de una sola sesión: todo se guarda en `localStorage` de este navegador, con datos sintéticos.

## Cómo correrlo

Necesitás Node 22 y npm.

```bash
npm ci
npm run dev        # abre http://localhost:3100
```

Entrá con la clave de demo `vion2026` y elegí un perfil.

## Pantallas

| Ruta | Para qué |
| --- | --- |
| `/` | Entrada: clave simple + perfil de demo (Operación, Revisor, Auditor) |
| `/panel` | Publicados, borrador, pausados, precio promedio de **publicados** («Sin servicios publicados» si no hay) y por categoría |
| `/servicios` | Lista con filtros, exportar CSV, Editar, Duplicar (copia en Borrador «(copia)»), Archivar con confirmación |
| `/servicios/nuevo`, `/servicios/[id]` | Formulario con validaciones y simulador (precio × cantidad, nunca menos que el mínimo) |
| `/propuestas` | Propuestas de cambio (Operación/Revisor crean, Revisor decide; el creador no puede aprobar) y cierres con precios congelados |
| `/historial` | Movimientos por registro y período (límites inclusivos, hora de Ciudad de México), exportable a CSV, sin borrado |
| `/contacto` | Formulario de contacto público (sin clave): nombre, correo o teléfono, servicio, fecha, mensaje |
| `/solicitudes` | Lista de solicitudes del formulario: pendientes/todas, marcar atendida |
| `/control` | Conciliación ficha vs. eventos, CSV del filtro, copia JSON versionada, restauración con validación previa, caso 2300 y pruebas del motor |

## Cómo cambiar la clave del panel

Editá `CLAVE_PANEL` en `src/lib/tarifario/config.ts`. **No es autenticación real**: la clave está en el código y la
pantalla lo dice. Los perfiles tampoco son permisos reales entre dispositivos.

## Datos sintéticos

- Se arman en `src/lib/tarifario/semilla.ts`. El catálogo (9 servicios, 5 categorías) sale del encargo; los precios son de ejemplo.
- Se cargan **solo si no existe** la clave `vion-tarifario` en `localStorage`. Una lista guardada vacía no se vuelve a sembrar.
- Antecedentes: 6 comandos (`cmd-0001`…`cmd-0006`): 5 aplicados con revisiones 1 a 5 que explican el estado inicial
  (importación, ajuste de precio, publicación, cambio de mínimo, pausa) y 1 rechazado por revisión desactualizada, sin evento.
  2 propuestas (una pendiente, una rechazada) creadas por Lucía Paredes (Operación) y decididas por Martín Ocampo (Revisor), y 1 cierre «Tarifario octubre 2026».
- Para empezar de cero: **Control → Volver a los datos de ejemplo** (solo toca la clave de esta app).

## Qué está simulado

- **Correos: no hay.** Nada manda mails. Las propuestas, los cierres y las decisiones solo se registran en la app
  (estado e historial); nadie recibe aviso. Si quieren avisar a alguien, hay que hacerlo a mano.
- **WhatsApp y otra mensajería: no hay.** No existe ningún botón ni enlace que envíe mensajes. Lo más parecido es
  exportar un CSV o una copia JSON y compartirla por fuera.
- **Formulario de contacto: solo local.** Cada solicitud se guarda en `localStorage` (clave `vion-solicitudes`) del
  navegador donde se envió; el panel de Solicitudes solo ve las de ese mismo navegador. No se manda ningún correo.
- **Pagos y cobros: no hay.** Los precios son solo de consulta; no se factura ni se cobra nada.
- **Mapas, IA y servicios externos: no hay.** La app no hace ninguna llamada a internet para sus datos.
- **Qué sí se comporta «como si fuera real», pero dentro del navegador:** guardar, duplicar, archivar, aprobar o
  rechazar propuestas, congelar precios en un cierre y el historial. Todo queda en `localStorage` y se pierde si se
  borran los datos del navegador (por eso existe la copia JSON en Control).
- **Entrada y perfiles:** la clave está en el código y los perfiles son de demostración, no permisos reales.
- **Fallo de guardado:** Control → Hacer fallar el próximo guardado (`simulacion` en `tienda.ts`) fuerza un error una sola vez.
- **Datos de ejemplo:** salen de `semilla.ts`; precios y personas son ficticios.

## Modelo y reglas

- `src/lib/tarifario/tipos.ts`: Servicio (dato editable), Evento y Cierre (instantáneas históricas), Comando, Propuesta. Estado guardado: `{ schemaVersion: 2, revision, origen, servicios, propuestas, cierres, eventos, comandos }`.
- `src/lib/tarifario/motor.ts`: funciones puras, sin React. `ejecutar(estado, comando)` valida permisos del perfil, referencias, estado previo y versión esperada antes de producir el estado nuevo.
  - Mismo id de comando con los mismos datos → un solo efecto y el mismo resultado; con otros datos → rechazo sin escrituras.
  - Versión desactualizada → `CONFLICTO`, nada se escribe.
  - La unidad de cobro se congela al publicar el servicio.
  - Archivar es baja lógica: sale de listas y contadores, conserva historial.
  - Aprobar una propuesta crea un evento `correccion` vinculado; nunca se reescriben eventos anteriores.
  - Contadores y promedios siempre se calculan; no se guardan aparte.
- `src/lib/tarifario/almacen.ts`: adaptador de guardado. Persiste una vez y recién después informa éxito; si `setItem` falla, el estado y el borrador quedan intactos y se reintenta con el mismo id.
  Migra copias v1 (`schemaVersion: 1`, solo servicios) a v2 (revisión 1, eventos y comandos vacíos) y rechaza completas las copias desconocidas, cortadas, con ids repetidos o referencias inexistentes.

Transiciones de estado válidas: Borrador ↔ Publicado ↔ Pausado (cualquiera por edición); cualquiera → Archivado (sin vuelta).

| Perfil | Puede |
| --- | --- |
| Operación | Crear, editar, duplicar, archivar, proponer cambios, restaurar copias |
| Revisor | Proponer, aprobar/rechazar propuestas de otros, hacer cierres, restaurar copias |
| Auditor | Solo consultar panel, historial, conciliación y exportar |

## Pruebas

Las pruebas del motor (`src/lib/tarifario/pruebas.ts`) corren con reloj fijo y adaptador en memoria:

- En la app: **Control → Correr pruebas**.
- En la terminal: `npx tsx -e "import('./src/lib/tarifario/pruebas.ts').then(m => console.table(m.correrPruebas()))"`

Cubren: semilla, primera visita, simulador (servicio 3 con 2 horas → mínimo 3, $10.500), caso 2 jornadas × 1000 + 3 horas × 100 = 2300 en dos bases,
promedio solo de publicados, validaciones, duplicar, archivar, idempotencia, conflicto, fallo del guardado, unidad congelada,
permisos, propuestas, ajuste vinculado, migración v1 y copias inválidas.

Invocar el motor sin botones (consola del navegador, dentro de la app):

```js
tarifario.ejecutar({ id: 'x1', tipo: 'CREAR_SERVICIO', entidad: 'catalogo', actor: tarifario.actores.auditor,
  instante: new Date().toISOString(), revisionEsperada: null, datos: {} })
// → { ok: false, codigo: 'SIN_PERMISO', ... }
```

Para probar el fallo de guardado a mano: **Control → Hacer fallar el próximo guardado** y guardá un servicio.
