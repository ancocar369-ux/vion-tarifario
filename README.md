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

## Categorías comerciales

El encargo pide exactamente **5 categorías**. Son una lista cerrada en `src/lib/tarifario/config.ts` (`CATEGORIAS`) y
en el tipo `Categoria` de `src/lib/tarifario/tipos.ts`: no se puede guardar ni restaurar un servicio con otra.

| # | Categoría | Servicios de ejemplo (unidad · precio base · mínimo · estado inicial) |
| --- | --- | --- |
| 1 | **Streaming** | `srv-001` Transmisión en vivo multicámara (evento · $38.000 · 1 · Publicado) |
| 2 | **Circuito cerrado** | `srv-002` Circuito cerrado deportivo para pantalla gigante (evento · $24.000 · 1 · Publicado)<br>`srv-003` Circuito cerrado empresarial para juntas y capacitaciones (hora · $3.500 · 3 · Publicado) |
| 3 | **Producción de contenido** | `srv-004` Producción de programa o reality (jornada · $65.000 · 2 · Borrador)<br>`srv-005` Producción corporativa premium (jornada · $48.000 · 1 · Publicado) |
| 4 | **Exteriores** | `srv-006` Unidad de exteriores con sala de control (evento · $55.000 · 1 · Publicado) |
| 5 | **Renta** | `srv-007` Renta de estudio de 160 m² con crew (hora · $2.800 · 4 · Publicado)<br>`srv-008` Paquete multicámara en vivo para producciones foráneas (jornada · $42.000 · 1 · Borrador)<br>`srv-009` Paquete unidad de exteriores para producciones foráneas (jornada · $60.000 · 1 · Pausado) |

El panel muestra un bloque por cada una de las 5 categorías, y la lista de servicios y el CSV se pueden filtrar por categoría.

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

## Conciliación manual paso a paso (caso completo)

Sirve para que cualquier revisor compruebe, solo con la app y este documento, que los contadores, el precio promedio
y los eventos coinciden. No hace falta ningún dato externo: todo sale de los datos de ejemplo. Montos en pesos
mexicanos, sin decimales.

### 1. Partir de los datos de ejemplo

1. Entrá con la clave `vion2026` y el perfil **Revisor**.
2. Andá a **Control → Volver a los datos de ejemplo** y confirmá.

### 2. Calcular a mano el estado inicial

Con la tabla de «Categorías comerciales» de arriba (los 9 servicios, ninguno archivado):

| Cuenta | Detalle | Resultado esperado |
| --- | --- | --- |
| Servicios activos | `srv-001` a `srv-009` | **9** |
| Publicados | 001, 002, 003, 005, 006, 007 | **6** |
| En borrador | 004, 008 | **2** |
| Pausados | 009 | **1** |
| Archivados | — | **0** |
| Precio promedio de publicados | (38.000 + 24.000 + 3.500 + 48.000 + 55.000 + 2.800) ÷ 6 = 171.300 ÷ 6 | **$28.550** |
| Revisión del tarifario | 5 comandos aplicados (`cmd-0001` a `cmd-0005`); `cmd-0006` fue rechazado y no cuenta | **5** |
| Eventos | `cmd-0001` da de alta 9 servicios (`evt-0001`…`evt-0009`) + 1 evento por cada uno de `cmd-0002`…`cmd-0005` (`evt-0010`…`evt-0013`) | **13** |
| Propuestas aprobadas con ajuste | `prp-001` está pendiente y `prp-002` rechazada | **0** |

Los 4 cambios posteriores a la importación explican por qué la ficha no es igual a la carga original:

| Comando | Evento | Servicio | Cambio |
| --- | --- | --- | --- |
| `cmd-0002` | `evt-0010` | `srv-003` | Precio $3.200 → $3.500 |
| `cmd-0003` | `evt-0011` | `srv-005` | Borrador → Publicado |
| `cmd-0004` | `evt-0012` | `srv-007` | Mínimo 3 → 4 horas |
| `cmd-0005` | `evt-0013` | `srv-009` | Publicado → Pausado |
| `cmd-0006` | (ninguno) | `srv-001` | Rechazado por revisión desactualizada: no cambia nada |

### 3. Comparar con la app

1. **Panel:** tiene que decir 6 publicados, 2 en borrador, 1 pausado y precio promedio $28.550.
2. **Control → Conciliación:** cada fila muestra el mismo número en «Ficha» y en «Desde eventos», con ✓, y arriba la
   etiqueta **Cuadra**. «Ficha» sale de los servicios guardados; «Desde eventos» reconstruye cada servicio solo con la
   última foto de su historial, sin mirar la ficha.
3. **Historial:** sin filtros, aparecen los 13 eventos `evt-0001`…`evt-0013`.
4. **Control → Comandos registrados:** `cmd-0001`…`cmd-0005` dicen «Aplicado · rev. 1» a «rev. 5» y `cmd-0006` dice
   «Rechazado», sin evento.

### 4. Aplicar un cambio y volver a conciliar

1. En **Propuestas**, abrí `prp-001` (Lucía Paredes propone subir `srv-001` de $38.000 a $41.000).
2. Con el perfil Revisor (Martín Ocampo, otra persona), tocá **Aprobar y aplicar**.
3. Calculá a mano el nuevo estado:

| Cuenta | Detalle | Resultado esperado |
| --- | --- | --- |
| Publicados | Siguen siendo los mismos 6 | **6** |
| Precio promedio de publicados | (171.300 − 38.000 + 41.000) ÷ 6 = 174.300 ÷ 6 | **$29.050** |
| Revisión del tarifario | 5 + 1 comando aplicado | **6** |
| Eventos | 13 + `evt-0014` (ajuste `correccion` sobre `srv-001`) + `evt-0015` (propuesta aprobada) | **15** |
| Propuestas aprobadas con ajuste | `prp-001` con su ajuste `evt-0014` | **1** |

4. Volvé a **Control → Conciliación**: tiene que mostrar esos valores en las dos columnas y la etiqueta **Cuadra**.
5. Revisá que el cierre «Tarifario octubre 2026» (`cie-001`, en **Propuestas**) sigue mostrando $38.000 para `srv-001`:
   los cierres congelan los precios y no cambian con ajustes posteriores.

### 5. Cálculo por bases (caso 2300)

En **Control → Caso «Tarifario de rodaje con horas y jornadas»**: 2 jornadas × $1.000 = $2.000 y 3 horas × $100 =
$300. Cada unidad es su propia base y no se suman horas con jornadas: total **$2.300** en **2 bases**.

Y en el simulador de `srv-003` (hora · $3.500 · mínimo 3): con 2 horas cobra el mínimo, 3 × $3.500 = **$10.500**.

### Si algo no cuadra

La fila muestra «Difiere» y «Detalle de diferencias» dice qué servicio y qué campo no coinciden (por ejemplo
`srv-003: precio en la ficha es «3500» y según eventos «3200»`). Para volver al punto de partida: paso 1.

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
