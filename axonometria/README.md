# Axonometría · Taller de piezas

Herramienta web local para crear piezas de dibujo técnico con cubos, prismas rectangulares y rampas. Los ejes visibles son **X = ancho, Y = vertical y Z = profundidad**. En las vistas axonométricas iniciales, X y Z se abren hacia delante desde el origen posterior y Y sube verticalmente. El origen de los ejes de la lámina coincide exactamente con el origen local de la pieza, sin desplazar ni recortar un eje por separado. Abre `index.html` directamente o accede desde el catálogo de herramientas. No necesita instalación, bibliotecas externas, compilación ni conexión a Internet.

## Construir

- Elige **Cubo**, **Rectángulo** o **Rampa** y sus medidas en módulos. Un cubo mantiene iguales sus tres medidas. Cada módulo mide inicialmente 20 mm; puedes cambiarlo.
- Haz clic en la rejilla o en una cara plana para encajar un bloque. La previsualización marca en azul una posición válida y en rojo un espacio ocupado o fuera de los límites. El botón **Añadir bloque** busca una posición disponible, preferentemente conectada a la pieza.
- **Girar rampa** cambia la dirección de la pendiente en pasos de 90°. El prisma rectangular puede tener ancho, fondo y altura diferentes.
- **Seleccionar** permite cambiar coordenadas y medidas, duplicar o eliminar un bloque. Mayús + clic selecciona también desde Añadir. **Borrar** o el clic derecho eliminan el bloque pulsado.
- Arrastra para orbitar, usa la rueda o una pinza de dos dedos para acercar. Mayús + arrastrar desplaza la pieza. Las flechas inferiores giran la vista 90° y **Encuadrar** centra el conjunto.

Atajos: **A** añadir, **V** seleccionar, **B** borrar, **R** girar la selección o la rampa nueva, **F** encuadrar, **Suprimir** eliminar, **Ctrl+Z** deshacer, **Ctrl+Mayús+Z** rehacer y **Ctrl+S** guardar. La pieza admite 80 bloques en una rejilla de 16 × 16 × 16 módulos. Dimensiones enteras entre 1 y 8. Se reservan las cajas rectangulares envolventes: dos bloques no pueden solapar sus volúmenes reservados, tampoco dentro del hueco de una rampa.

## Generación automática

Configura de 1 a 40 bloques, de los cuales hasta 12 pueden ser rampas, una base máxima de 3 a 12 módulos por lado y una altura máxima de 1 a 10 módulos.

- **Todos los bloques conectados** crea un solo conjunto. La conexión requiere área positiva entre caras coplanares; una arista o un vértice de contacto no cuentan.
- **Sin bloques flotantes** exige apoyo en el suelo o en caras superiores horizontales. Sin voladizos, la base queda completamente apoyada; al permitirlos, al menos una parte de su base tiene apoyo.
- **Líneas ocultas en alzado y planta** exige que **ambas vistas** tengan trazos ocultos reales. Desactivado, **ninguna de las dos** tiene ocultas. Se descuentan las aristas traseras que coinciden con un contorno visible y que, por tanto, no producirían una línea discontinua en el dibujo. No depende de tener rampas: también funciona con cubos y prismas rectangulares.
- **Permitir voladizos** posibilita las ocultas en planta; se activa automáticamente al pedir ocultas con apoyo. Los bloques siguen conectados y tienen apoyo parcial. Al retirar esa condición, se recupera el ajuste sin voladizos.
- La **semilla** y las mismas opciones repiten la geometría. Vacía crea una semilla nueva. La generación conserva los milímetros por módulo y no sustituye la pieza si las condiciones son imposibles. Deshacer recupera el trabajo anterior.

La visibilidad de las ocultas del generador se comprueba en alzado y planta, no en la cámara axonométrica. Las ocultas del editor y la lámina se pueden mostrar u ocultar por separado.

## Láminas: contenido y presentación

**Preparar lámina** ofrece tres modalidades:

1. **Solo vistas**: coloca únicamente las figuras elegidas a la izquierda. No añade ejercicio, retícula ni zona de dibujo a la derecha.
2. **Axonometría con ejes**: da las vistas a la izquierda y los ejes X, Y, Z a la derecha. Permite elegir isométrica, dimétrica o caballera 1/2 y añadir una retícula opcional. La pestaña Solución incluye la axonometría completa.
3. **Cambio de plano**: **Proyectar hacia** permite elegir **Derecha** o **Izquierda**. Las figuras de partida se colocan en el lado opuesto, una por fila, para dejar espacio de construcción en el sentido elegido. Solo se muestra una **flecha amarilla desde un vértice hasta el lugar de su nueva proyección**; no hay línea azul, nombres de punto ni recuadros. Ajusta o arrastra la flecha para cambiar su dirección; el ángulo mostrado es 0° horizontal en el sentido elegido, positivo hacia arriba. La pestaña **Solución** dibuja la nueva vista completa a la misma escala, con las aristas ocultas discontinuas. El vértice correspondiente coincide con la punta de la flecha. La transformación conserva la coordenada paralela al eje implícito de cambio y transfiere las diferencias de cota o alejamiento a la dirección de la flecha. Su posición fija la traslación de la nueva vista; la longitud de la flecha reserva espacio, no representa una cota de la pieza. Al girar, la separación se calcula en la dirección de la flecha para evitar distancias desmesuradas cerca de la vertical. Cada construcción se encuadra en una fila fija y la escala común aprovecha su altura para mantener todas las soluciones dentro de la lámina.

Se pueden incluir o excluir individualmente alzado, planta, perfil derecho, perfil izquierdo, alzado posterior y planta inferior. Es obligatorio seleccionar al menos una vista. Solo vistas y Axonometría conservan la distribución del primer diedro. Cambio de plano ofrece una fila independiente por vista. Todas las vistas y las nuevas proyecciones de una lámina comparten una misma escala física. **Mostrar encabezado** y **Mostrar pie de página** se activan o desactivan independientemente, y el dibujo aprovecha el espacio liberado. **Mostrar nombres de las vistas** permite incluir u ocultar los rótulos Planta, Alzado y los perfiles en las tres modalidades, sus soluciones y los lotes. El sentido elegido se conserva en el navegador y se aplica a la lámina, la solución, el PDF y los ZIP de los lotes. Estos ajustes se conservan en este navegador.

Las láminas son A4 horizontales. **Imprimir** imprime la pestaña actual. En Axonometría con ejes y Cambio de plano, **Imprimir con solución** genera dos páginas: lámina y solución. La solución axonométrica se ajusta al espacio disponible y no tiene por qué compartir la escala de las vistas. Para conservar medidas, imprime al 100 % y desactiva los encabezados y pies añadidos por el navegador. También puedes descargar la lámina en SVG.

## Generar múltiples láminas

Desde Construir o Preparar lámina, **Generar múltiples láminas** crea de 1 a 100 piezas diferentes con las opciones de contenido, vistas, encabezado y pie de la lámina. Sus controles permiten configurar bloques, rampas, límites, conexión, apoyo y ocultas. En Cambio de plano, **Direcciones aleatorias por lámina** da un ángulo independiente en cada vista de cada lámina, entre −35° y +35° en el sentido elegido; desactivado, conserva los ángulos elegidos manualmente.

El generador del lote no modifica la pieza abierta ni su historial. Se puede configurar incluso sin una pieza abierta. La semilla del lote y el índice identifican cada documento. La vista previa permite recorrer las láminas antes de imprimir. Si cambias las opciones, aparece un aviso para generar un lote nuevo; los resultados anteriores conservan su configuración.

- **Imprimir / PDF** imprime una página por lámina.
- En Axonometría con ejes y Cambio de plano, **Intercalar soluciones** produce lámina 1, solución 1, lámina 2, solución 2…
- **ZIP SVG** descarga todas las láminas e incluye las soluciones si se han marcado.
- **ZIP JSON** contiene los proyectos editables de todas las piezas.
- **Cancelar** detiene la preparación. Cancelar la impresión o la descarga conserva el lote generado.

## Idiomas

El selector **ES / CA** cambia entre castellano y catalán. Traduce controles, ayuda, avisos, validaciones, vista previa, documentos SVG y PDF, y el generador múltiple. Conserva los nombres escritos por el usuario. La preferencia se guarda en el navegador y el enlace de regreso transmite el idioma al catálogo. También admite `?lang=es` y `?lang=ca` al abrir la herramienta.

## Proyectos y datos

**Guardar** descarga `.axonometria.json`. **Abrir** valida y recupera bloques, medidas y semilla. Las importaciones con solapamientos, coordenadas no enteras, dimensiones inválidas o demasiados bloques se rechazan. Hay autoguardado en `localStorage`, según disponibilidad del navegador. Los datos no se envían a ningún servidor. En `file://`, el comportamiento del almacenamiento depende del navegador; el archivo JSON permite conservar el trabajo.

## Implementación y verificación

- `geometry.js`: mallas convexas, contacto entre caras, cobertura de apoyos, unión visual, proyección, rayos y oclusión por profundidad.
- `generator.js`: generación determinista con validación de las condiciones.
- `render.js`: caras con WebGL y profundidad; respaldo Canvas 2D y contornos vectoriales.
- `sheet.js` y `sheet-ui.js`: modalidades, vistas, encabezado, pie, ejes, referencias arrastrables e impresión.
- `batch.js` y `batch-ui.js`: documentos independientes, generación múltiple, ZIP y paginación.
- `i18n.js`: castellano/catalán en la interfaz y las láminas.
- `app.js`: interacción, historial, guardado, generador y vistas.

La unión visual divide aristas en los planos de los bloques y analiza la sección transversal de la unión: elimina juntas coplanares y aristas interiores, conservando escalones y concavidades. El modelo y su despiece se conservan editables. La oclusión fragmenta las aristas en los cambios reales de profundidad. Después se restan los tramos ocultos que coinciden con segmentos visibles.

Ejecuta `node --test tests/*.test.cjs`. Las pruebas cubren los cuatro giros de rampas, contactos con área, eliminación de juntas, aristas cóncavas, inversas de proyección, ocultas, apoyos completos, semillas y condiciones del generador, validación y láminas. También se verifican en Chrome la colocación con el ratón, edición, borrado, giro, historial, exportación, importación, diseños responsivos y los PDF de una y dos páginas. La portada del catálogo es una captura real del editor.

Las comprobaciones incluyen las 63 combinaciones no vacías de vistas en las tres modalidades, encabezado y pie independientes, direcciones por cuadro, castellano/catalán, lotes y archivos ZIP. Verificado en Chrome: lotes de 3 páginas, 6 con soluciones alternadas y 100 páginas sin encabezado ni pie; ninguna hoja está vacía.

Los campos de coordenadas respetan X/Y/Z en pantalla. Los archivos de proyecto v1 conservan el orden interno [ancho, profundidad, altura] para abrir las piezas anteriores sin alterar su geometría.

También se verifican la ocultación persistente de nombres, la ausencia de la línea azul, las nuevas proyecciones completas y su coincidencia con las puntas de las flechas, la escala común y la impresión alternada de los cambios de plano.

Las pruebas de giro cubren ambos sentidos, incluidos ángulos de 0,001° junto a la vertical, piezas altas o estrechas, rampas, las seis vistas y todas las combinaciones de encabezado, pie y nombres.
