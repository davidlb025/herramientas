# Caja de Herramientas

Hub de aplicaciones web estáticas de David López Borrego. Se publica en
`https://davidlb025.github.io/herramientas/`, como sitio de proyecto de GitHub Pages.
El portafolio principal enlaza a esa dirección; este repositorio contiene el hub
y las aplicaciones, cada una en su propia carpeta.

## Contenido

- `index.html`: catálogo, búsqueda, filtros e idiomas de la Caja de Herramientas.
- `shared/`: paleta, tipografía, selector de temas y estilos del catálogo.
- `estatica_maquinas/index.html`: nueva versión del Taller de Estática facilitada
  por David, con temas claro/oscuro y enlace de regreso al hub.
- `pizarradt/index.html`: Pizarra DT, taller de dibujo técnico con construcciones
  geométricas, capas, importación de PDF e imágenes y exportación PDF / PNG / SVG.
  Conserva su interfaz en español y permite volver al hub con el idioma de entrada.
- `pizarra_investigacion/index.html`: tablero de corcho con post-its, imágenes,
  documentos PDF y Markdown y chinchetas configurables. Activa Hilo y elige
  dos chinchetas para unirlas. Los documentos se abren al pulsar su ficha y la
  pizarra se guarda automáticamente en el navegador. El botón de la barra
  oculta la cabecera y encuadra toda la pizarra en una vista fija, con los
  controles flotando sobre el corcho. Cada foto
  admite un título opcional y puede mostrarse con o sin fondo de papel.
- `voz_en_off_adder/index.html`: Voz en off, editor local en un único HTML para
  añadir audio o grabar narración sobre MP4, WebM y WebP. Permite ajustar la mezcla,
  sincronización y encuadre, y exportar MP4 (si el navegador lo admite), WebM o WAV.
  Incluye un enlace de regreso a la Caja conservando el idioma de entrada.
- `.nojekyll`: sirve los archivos directamente en GitHub Pages.
- `.gitignore`: excluye contexto local, pruebas, cachés, dependencias y paquetes.

Las portadas originales son capturas reales incrustadas en el HTML, de **1891 × 909 píxeles**,
mostradas completas y con su proporción original. El Taller de Estática conserva
la imagen PNG facilitada por David, sin recomprimir. La portada de Pizarra DT
muestra su ejemplo integrado «Estudio de construcciones». La portada de Voz en off
muestra el editor listo para cargar un archivo, con su captura real incrustada. No son imágenes
generadas ni representan resultados calculados por el hub.
La Caja y las aplicaciones usan Space Grotesk y DM Sans desde `shared/`.
El selector de día y noche comparte la preferencia del Portfolio cuando se
sirven desde el mismo origen. Para abrir una herramienta sin servidor, conserva
la estructura de carpetas para que su HTML pueda cargar `../shared/`.

## Añadir una herramienta

1. Crear una carpeta, por ejemplo `mi_herramienta/`, con su `index.html` y recursos.
2. Buscar `id="tool-catalog"` dentro del `index.html` principal y añadir una
   entrada al catálogo, copiando la estructura de la existente:
   `id` único, `path: 'mi_herramienta/'`, categoría y textos en ES / CA / EN.
   `summary` es la frase breve visible bajo el título; `description` permite
   ampliar la información que consulta el buscador. Toda la tarjeta abre la aplicación.
   Las rutas de aplicaciones e imágenes deben ser relativas, sin `/` inicial.
3. Usar la misma clave `category` para herramientas de la misma categoría y el
   mismo `categoryName`. El filtro por categorías aparece cuando hay más de una.
4. Incluir una imagen real y su texto alternativo. Se admite una URI `data:` o
   una ruta relativa a una imagen dentro de la carpeta de la aplicación.
   Las portadas están en los metadatos `id="statics-cover"` , `id="pizarra-cover"` y `id="voice-cover"`.
   Añadir también el enlace de respaldo de la nueva aplicación en `<noscript>`.
5. Incluir `../shared/theme.js` en la cabecera, `../shared/toolbox.css` tras el
   CSS de la aplicación y un botón `class="toolbox-theme" data-toolbox-theme hidden`.
   Usa las variables `--tb-*` para la interfaz y el evento `toolbox-theme-change`
   para redibujar un lienzo si sus colores dependen del tema.
6. Subir los cambios. No hay compilación ni dependencias que instalar.

El buscador consulta nombre, descripción, categoría y etiquetas e ignora tildes.
El hub acepta `?lang=es`, `?lang=ca` y `?lang=en`, conserva la preferencia del
portafolio y la transmite a cada aplicación. Cada aplicación decide si admite
ese parámetro y puede tener su propio selector de idioma.

## GitHub Pages

En **Settings → Pages**, elegir **Deploy from a branch**, rama `main`, carpeta
`/ (root)`. Conservar el nombre del repositorio `herramientas` para obtener la
ruta `/herramientas/`. No añadir un dominio personalizado a este repositorio.
`.nojekyll` permite servir directamente todos los archivos estáticos.

La configuración de Pages debe activarse en GitHub si aún no lo está. Esta entrega
prepara los archivos; no modifica ajustes del repositorio ni publica cambios.

## Vista local

Desde la raíz del repositorio: `python -m http.server 8000`.
Abrir `http://localhost:8000/`. Los enlaces a las aplicaciones funcionan en ese
servidor y bajo `/herramientas/`. Los enlaces al portafolio apuntan a `/`, como
corresponde al despliegue real; un servidor aislado del hub no incluye el portafolio.

La búsqueda, idiomas y catálogo funcionan en el navegador. Sin JavaScript se
mantienen enlaces directos al Taller de Estática, Pizarra DT y Voz en off.

El hub, el Taller de Estática, Pizarra DT y Voz en off incluyen el mismo favicon del portafolio incrustado en sus HTML. No requieren una carpeta assets ni un archivo de favicon externo.

## Diédrico 3D

`diedrico/index.html`: taller local de geometría descriptiva en español y catalán. Permite crear planos, rectas y sólidos; alinear elementos y compartir ejes de giro; orientar la geometría a VM/canto/punta respecto a planta, alzado y perfiles; y preparar láminas SVG/PNG o impresión/PDF con vistas seleccionables. Incluye rejilla espacial, coordenadas exactas, historial y guardado JSON. Su portada es una captura real de 1280 × 780 px, incrustada sin recorte en el catálogo. No necesita bibliotecas externas ni compilación. Consulta `diedrico/README.md` para los convenios y límites.

También permite alargar rectas con centro o extremo fijo y editar contornos de planos: añadir, mover y eliminar vértices o aristas, con coordenadas locales y arrastre en VM. Estas formas se conservan al guardar y exportar.

La exportación permite personalizar u ocultar el pie de página y muestra correspondencias geométricas con traslado de profundidad a perfiles mediante mitras de 45°.

La presentación de lámina permite ocultar títulos y usar el modo parcial de rectas y planos: se eliminan interiores proyectados de otros planos, se amplían los huecos de los cruces y se mantienen puntos en los extremos interiores. La separación se regula en milímetros de papel.

La galería de Diédrico 3D incluye cinco ejercicios sin sólidos: Triángulo, plano y recta (geometría aportada por el usuario), Recta secante a un plano, Bisagra de planos, Paralelos y transversal y Tres planos concurrentes. Los nombres y descripciones están disponibles en español y catalán.


## Axonometría · Taller de piezas

`axonometria/index.html`: editor local en castellano y catalán para crear piezas con cubos, prismas rectangulares y rampas. Construcción por clic, medidas y coordenadas editables, giro, alzado, planta, perfiles y proyecciones axonométricas. Incluye despiece, historial, guardado JSON y exportación SVG.

El generador permite elegir bloques y rampas, tamaño máximo, conexión por superficies y apoyos. La condición de líneas ocultas se comprueba en alzado y planta y puede excluirlas en ambas vistas. Los voladizos permiten ocultas en planta, manteniendo apoyo y conexión. No depende de incluir rampas.

Las láminas permiten solo vistas a la izquierda, axonometría con ejes o cambio de plano con una flecha amarilla orientable por vista y elección de proyección hacia la izquierda o la derecha; las figuras se colocan en el lado opuesto. El cambio de plano incluye la nueva proyección resuelta con aristas ocultas discontinuas. Vistas, nombres de las vistas, encabezado y pie son configurables. El generador múltiple prepara hasta 100 láminas, con PDF y ZIP SVG/JSON; puede intercalar cada solución después de su lámina. Sin instalación, sin conexión y sin bibliotecas externas. Consulta `axonometria/README.md`.
