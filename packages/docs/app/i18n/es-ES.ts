import type { PluralLocaleMessages } from "./en-US";
import howto from "./guides/es-ES/howto.json";
export { default as about } from "./guides/es-ES/app-about.json";
export { default as modBenefits } from "./guides/es-ES/mod-benefits.json";

const esES = {
  alternatives: {
    intro:
      "¿Qué app podría sustituir a la que usas? Compara funciones y formatos de archivo y descubre qué tendrías que hacer de otra manera.",
    linkTitle: "Alternativas a {{product}}",
    hub: "Alternativas gratuitas",
    title: "Alternativas de código abierto a {{product}}",
    compareApps: "Comparar las apps",
    guideTitle: "Las mejores alternativas gratis a {{product}} en 2027",
    workflow: "Qué puedes hacer",
    compare: "Comparar",
    diagram: {
      title: "Comparativa de tldraw y Excalidraw",
      test: "Compatibilidad del portapapeles",
      steps:
        "Abre uno de los archivos en su editor y arrastra el cuadro «Triage». Ambas flechas deberían acompañarlo. Copiamos los tres cuadros de Excalidraw a tldraw, guardamos los dos dibujos y volvimos a abrirlos. Se conservaron las tres etiquetas y ambas flechas siguieron al cuadro al moverlo 130 px.",
      colors: "Colores de relleno",
      fix: "Los rellenos azul, violeta y verde pasaron a gris en tldraw. Cambiamos solo los rellenos en Excalidraw y repetimos la prueba. Esta vez se distinguían los tres colores. Si el color indica un estado, conserva las etiquetas.",
      original: "Original en Excalidraw",
      imported: "Tras pegar en tldraw",
      retry: "Tras cambiar la paleta",
      files: "Descargar el segundo par de archivos",
      method:
        "Prueba local con Excalidraw 0.18.1 y tldraw 5.7.0. Simulamos el pegado en el navegador. Los resultados pueden variar según la versión.",
      download: "Descargar {{file}}",
    },
    trials: {
      granola:
        "Meetily, Anarlog y Yogurt pueden resumir llamadas en tu propio ordenador. Graba primero una llamada corta de prueba y comprueba los nombres y las fechas.",
      "wispr-flow":
        "Hex pegó en el cursor y eliminó las muletillas en nuestra prueba en Linux, y siguió funcionando sin conexión. Handy es dictado offline sencillo y OpenWhispr añade limpieza y traducción. Elijas la que elijas, di el mismo nombre y la misma frase en cada app y comprueba los nombres que escribe, incluso los que añadiste a su vocabulario.",
      "openai-skydive":
        "En un Mac, Freefall es lo que más se acerca a Skydive gratis. Opensky, DeskDive y LocalDive necesitan más comprobación. Escojas la que escojas, empieza con algo pequeño y abre el archivo para asegurarte de que está bien.",
      tldraw:
        "Usa Excalidraw para esbozar una idea en equipo en tiempo real con cifrado de extremo a extremo. Si prefieres organizar varios diagramas en páginas separadas dentro de un mismo archivo, elige tldraw.",
      "google-docs":
        "Revisa una copia en WordCraft con el control de cambios. Si tu equipo edita en tiempo real, comprueba esa función antes de cambiar.",
      outlook:
        "MailCraft reúne el correo, las citas, los contactos y las tareas en una sola ventana. La edición para navegador abre una bandeja de entrada de ejemplo sin conexión, para que puedas explorar el diseño sin conectar tu cuenta. En un Mac, Get crea la edición para Mac.",
      figma:
        "Abre un archivo de Figma en OpenPencil. En FigCraft, enlaza dos pantallas en un prototipo interactivo antes de migrar una biblioteca compartida.",
      "google-photos":
        "Crea un álbum en Linux x64 y revisa la cronología y los favoritos.",
      finder: "Abre una carpeta de fotos y alterna entre mosaicos y listas.",
      sibelius:
        "Escribe una partitura breve y comprueba la reproducción y la notación.",
      superhuman: "Archiva un hilo con el teclado y vuelve a buscarlo.",
      "apple-notes": "Etiqueta tres notas y busca una palabra del texto.",
      chatgpt:
        "Conecta tu modelo y compara la respuesta a una consulta habitual.",
      arc: "Abre dos espacios de trabajo y revisa las pestañas tras reiniciar.",
      dropbox:
        "Sincroniza una carpeta de prueba en dos dispositivos y desconecta uno.",
      pitch:
        "Crea una diapositiva interactiva en React y pruébala en la pantalla final.",
      typora:
        "Edita una tabla Markdown y un bloque de código mientras revisas la vista previa.",
      "google-chrome":
        "Prueba el inicio de sesión y el pago con el bloqueo de rastreadores activo.",
      onenote:
        "NoteCraft guarda tus notas dentro de la aplicación, en tu ordenador.",
      "google-sheets":
        "Prueba fórmulas y filtros. Esta versión de Univer no importa ni exporta archivos de Excel.",
      "vs-code":
        "VS Code (OSS) reúne Git y la terminal en una sola ventana. Busca tus extensiones en Open VSX. En un Mac con chip de Apple, Lapce ofrece comandos de Vim y CodeEdit tiene una interfaz nativa en Swift.",
      warp: "Divide la terminal y prueba tus atajos en ambos paneles.",
      "claude-code":
        "Conecta un proveedor de modelos y revisa las diferencias de un cambio pequeño.",
      manus:
        "Revisa una sesión local antes de activar canales o tareas programadas.",
      conductor:
        "Pide editar un archivo y compara la explicación con el diff de Git.",
      "dbdiagram-io":
        "Relaciona dos tablas y revisa la clave externa del SQL generado.",
      tableplus:
        "Prueba una consulta de solo lectura en DBeaver y revisa los tipos de columna.",
      amplitude:
        "Conecta tu proyecto de PostHog Cloud y compara el embudo en el mismo período.",
      omnigraffle:
        "Añade una rama a un grafo DOT y revisa el diseño automático.",
      midjourney:
        "Ejecuta el flujo de ejemplo y revisa los modelos y la memoria necesarios.",
      "final-cut-pro":
        "Monta una entrevista con dos ángulos y revisa la sincronización de las voces.",
      "ableton-live":
        "Combina un ritmo y una melodía y escucha si hay pausas al repetir el bucle.",
      photoshop:
        "Edita una máscara en una copia de un PSD con capas. Vuelve a abrirlo y compara los bordes y la fusión.",
      illustrator:
        "Prueba un logotipo con trazados anidados. Revisa las curvas al tamaño de impresión y el icono a 16 píxeles.",
      notion:
        "Recrea un proyecto con una nota y una base de datos. Comprueba los registros vinculados y los permisos del equipo.",
      capcut:
        "Monta un vídeo vertical con música. Revisa el encuadre y la sincronización del audio en un móvil.",
      gmail:
        "Conserva tu cuenta de Gmail. Responde en una conversación y comprueba la carpeta de enviados en ambos clientes.",
      "google-calendar":
        "Conserva tu cuenta de Google. Compara la próxima reunión periódica en ambos calendarios y en varias zonas horarias.",
      miro: "Dibuja un árbol de decisiones en equipo. Decide si necesitas trazos a mano alzada o un diagrama editable como texto.",
      "premiere-pro":
        "Monta una escena con diálogos y música. Comprueba la sincronización en cada corte.",
      pixelmator:
        "Compara en un retrato una edición con máscara y un ajuste de color en la foto RAW.",
      lightroom:
        "Revela una foto RAW a contraluz. Revisa las sombras y los tonos de piel antes de migrar toda la sesión.",
      "after-effects":
        "Recrea unos títulos breves. Revisa los tiempos y la transparencia sobre el vídeo de fondo.",
      indesign:
        "Maqueta dos páginas con un título a varias columnas. Comprueba los saltos de línea, el sangrado y los márgenes en papel.",
      acrobat:
        "Mueve dos páginas de una copia del PDF. Revisa los enlaces, la selección de texto y la protección.",
      powerpoint:
        "Recrea una diapositiva con fuentes propias y un gráfico. Comprueba los saltos de línea en la pantalla final.",
      excel:
        "Copia una hoja con fórmulas. Cambia un valor y compara totales, fechas y redondeos.",
      word: "Da formato a un documento con títulos y tablas. Compara saltos de página y fuentes en otro equipo.",
      todoist:
        "Planifica tres tareas con distintos plazos. Cronometra una sesión y comprueba qué pasa al día siguiente.",
      loom: "Graba un tutorial corto. Revisa el texto pequeño, el micrófono y quién puede abrir el enlace.",
      cursor:
        "Pide un cambio pequeño en un proyecto de prueba. Revisa las diferencias y ejecuta las pruebas antes de aceptarlo.",
      datagrip:
        "Usa una base de prueba en modo de solo lectura. Compara el resultado de una consulta y los tipos de columna.",
      lucidchart:
        "Dibuja una relación de uno a muchos. Elige entre un diagrama editable, SQL o código fuente en texto.",
      tinypng:
        "Comprime un logotipo transparente y una foto. Compara los tamaños y revisa los bordes a tamaño real.",
      audition:
        "Graba voz sobre audio de fondo. Escucha con auriculares para detectar saturación y transiciones bruscas.",
      autocad:
        "Dibuja una pieza acotada y comprueba unidades, dimensiones y escala en papel.",
      solidworks:
        "Modela un soporte con dos orificios. Cambia una medida y verifica que se mantengan las restricciones.",
      "substance-3d-painter":
        "Pinta sobre una costura UV. Examina el resultado desde varios ángulos antes de pintar todo el modelo.",
      "substance-3d-designer":
        "Crea un material repetido a distintas escalas. Revisa las uniones con varias iluminaciones.",
    },
  },
  guides: {
    mods: "Mods",
    appTitle: "Usa tu primera aplicación de escritorio",
    appIntro:
      "Prueba FigCraft en un Mac con chip de Apple. Puedes dibujar y guardar sin conectar un proveedor de IA.",
    install: "Instala Agent-Native",
    installBody:
      "Abre el DMG, arrastra Agent-Native a Aplicaciones y ábrelo desde allí. Para omitir la configuración, elige Set up later y luego Start without an agent.",
    open: "Abre FigCraft",
    openBody:
      "Abre Apps y mods (llamado Store en versiones anteriores), busca FigCraft y pulsa Get. Ábrelo en My Apps, crea un archivo y dibuja un rectángulo.",
    save: "Guarda y vuelve a abrir",
    saveBody:
      "Pulsa ⌘S, elige una carpeta y confirma con Guardar. Si cancelas, vuelve a pulsar ⌘S. Cierra el archivo y comprueba el dibujo con File → Open.",
  },
  store: {
    howto,
    comfyResizeAlt:
      "El paso de cambio de tamaño en ComfyUI junto a la foto reducida de la mariposa",
    comfyResizeCaption:
      "ComfyUI cambia el tamaño de una foto de una mariposa y muestra el resultado. No se usa ningún modelo.",
    codeServerPromoAlt:
      "Se escribe «export const dayPassFee = 15;» en pricing.ts en VS Code (OSS).",
    t3PromoAlt:
      "T3 Code añade una prueba al proyecto trail-log, ejecuta las pruebas y muestra que las cuatro han pasado.",
    photocraftPromoAlt:
      "Ajustar Curves en PhotoCraft ilumina toda la foto de la montaña y luego restaura el brillo original.",
    figcraftPromoAlt:
      "En FigCraft, la foto del faro se expande por el diseño Pacific Light y después se redondean sus esquinas.",
    hyperframesPromoAlt:
      "Desplazándose por el proyecto inicial «My first video» en HyperFrames con la línea de tiempo visible.",
    opencodePromoAlt:
      "OpenCode con un pequeño proyecto ficticio llamado trail-log abierto. Al escribir @src en el cuadro de mensaje se muestran la carpeta src y sus archivos TypeScript y CSS, la lista se desplaza y luego se borra el cuadro.",
    clipsChaptersAlt:
      "El mod «Copy chapters» de Clips muestra los títulos y las horas de inicio de cinco capítulos.",
    clipsLoopAlt:
      "El mod «Loop selection» de Clips repite la parte resaltada de la transcripción.",
    cliDesktop: "Agent-Native para escritorio",
    cliDownload: "Descargar para {{platform}}",
    cliTitle: "Tres formas de modificar una aplicación",
    cliBody:
      "Elige un mod en la aplicación de escritorio y pulsa Obtener, ejecuta un comando en la terminal o pide a tu agente de programación que lo aplique con la habilidad an-mod.",
    cliSetup: "Ver la guía de la habilidad y la CLI",
    cliTerminal: "Terminal",
    cliSkills: "Habilidades del agente",
    optionalMod: "Mod opcional",
    macApp: "App para Mac.",
    openCodeFiles:
      "Escribe @src en OpenCode para ver los archivos que puedes añadir a la conversación.",
    t3Tests:
      "T3 Code indica que las cuatro pruebas pasan tras añadir una para una lista vacía.",
    exampleAnswer: "Respuesta de ejemplo.",
    fullComparison: "Leer la comparación completa",
    modsIntro:
      "Los mods te permiten añadir funciones o cambiar el aspecto y el funcionamiento de la app.",
    modsDescription:
      "Busca mods por aplicación o tarea, consulta los cambios y ábrelos en Agent-Native.",
    modsWhat: {
      heading: "Haz que una app funcione a tu manera",
      intro:
        "¿Quieres más espacio para una foto o una herramienta nueva en tu editor? Elige un mod o pídele a tu agente de IA que lo cree.",
      all: "Todos",
      title: "Personaliza apps de código abierto con mods",
      body: "Añade un mod creado por otra persona o describe el cambio que quieres y pide a tu agente que lo haga. Puedes quitar un mod cuando quieras o compartir el tuyo para que otros lo usen. Los mods funcionan con muchas de las apps gratuitas y de código abierto de Apps y mods.",
      developers:
        "Para desarrolladores, es como un gestor de paquetes para cambios en el código fuente de una app.",
      guide: "Cómo funcionan los mods",
      darkroomBefore:
        "Una foto de un lago de montaña con menús en la parte superior y paneles acoplados a la derecha.",
      darkroomAfter:
        "La misma foto ocupa toda la ventana, con un panel de color y herramientas flotando encima.",
      with: "{{app}} con el mod {{mod}}",
    },
    univerLimit:
      "Esta edición de Univer no permite importar ni exportar archivos de Excel.",
    modGuides: {
      "photocraft-clean-cutout": {
        task: "Recorte limpio",
        workflow:
          "Elimina el fondo o selecciona el sujeto con la detección de Apple en macOS 14 o posterior.",
        alt: "Recorte limpio",
      },
      "lightcraft-darkroom": {
        task: "Tema Darkroom",
        workflow:
          "Elige Darkroom en Ver → Apariencia para usar paneles flotantes y una barra estrecha.",
        alt: "Tema Darkroom",
      },
      "figcraft-pdf-page-order": {
        task: "Orden de páginas del PDF",
        workflow:
          "En Archivo, ordena los marcos del PDF sin moverlos en el lienzo.",
        alt: "Orden de páginas del PDF",
      },
      "thread-notifications": {
        task: "Notificaciones por hilo",
        workflow:
          "Haz clic derecho en un hilo para activar avisos, sonido o silencio solo en ese chat.",
        alt: "Notificaciones por hilo",
      },
      "thread-compaction": {
        task: "Elige qué recuerda tu agente",
        workflow:
          "Haz clic derecho en un hilo y elige Compaction → Loop. Cada turno empieza con la nota del hilo. Pulsa el icono de bucle para editarla. El historial completo sigue visible.",
        alt: "El menú Compaction muestra Standard, Eager, Stateless y Loop, con Loop seleccionado.",
      },
      captains: {
        task: "Asigna una función a cada agente",
        workflow:
          "Crea un capitán en la barra lateral y describe su tarea. Ábrelo para retomar la conversación o buscar los hilos que inició.",
        alt: "Retratos pixelados de los capitanes sobre sus hilos en T3 Code.",
        link: "Captains · @be_arsh",
      },
      foyer: {
        link: "Foyer · @_spacepi",
        task: "Consulta lo que necesita tu atención",
        workflow:
          "En Inicio puedes responder preguntas, revisar fallos y retomar chats. Elige tarjetas y fondo en Customize Foyer. Incluye Fleet y Actividad en vivo.",
        alt: "Inicio con bandeja de entrada y chats recientes",
      },
      "foyer-fleet": {
        link: "Foyer · @_spacepi",
        task: "Organiza tus chats en un lienzo",
        workflow:
          "Abre Fleet junto al buscador. Arrastra las tarjetas para agruparlas, filtra con Live o pulsa un título para abrir el chat.",
        alt: "Seis tarjetas de chat conectadas a un equipo",
      },
      "foyer-activity": {
        link: "Foyer · @_spacepi",
        task: "Sigue los archivos que lee y modifica el agente",
        workflow:
          "Pulsa el icono de pulso en el chat. En Touched, elige un archivo para ver su historial. Activa Follow en Files para seguir al agente por las carpetas.",
        alt: "Tres archivos editados junto al chat",
      },
      "j3-code": {
        link: "J3 Code · @worlz_",
        task: "Dale a T3 Code un espacio compacto con estilo de vidrio",
        workflow:
          "Muestra los chats en una sola línea de forma predeterminada, pon las habilidades primero en el menú / y archiva los chats cerrados tras confirmar. Incluye Panel de espacio de trabajo y Selector de imágenes.",
        alt: "Chat de lista de lanzamiento e hilos compactos con detalles del espacio de trabajo.",
      },
      "workspace-panel": {
        link: "J3 Code · @worlz_",
        task: "Reúne detalles del espacio de trabajo y uso en un panel lateral",
        workflow:
          "Abre el panel lateral derecho compacto inspirado en J3 desde el control nativo de detalles del hilo para ver el espacio de trabajo y el uso juntos. Contrae las secciones que no necesites.",
        alt: "Espacio de trabajo y uso en el panel lateral.",
      },
      "image-switcher": {
        link: "J3 Code · @worlz_",
        task: "Salta directamente entre las imágenes de un grupo",
        workflow:
          "Abre un grupo de imágenes en T3 Code en escritorio y usa los botones con nombre debajo de la vista previa para cambiar al instante. Las teclas de flecha siguen funcionando.",
        alt: "Glacier.png seleccionada entre Dusk.png y Sunrise.png.",
      },
      "actual-budget-check-balances": {
        task: "Revisa una exportación de YNAB antes de importarla",
        workflow:
          "Elige Import my budget → nYNAB → Check balances without importing y selecciona la exportación JSON de tu plan. Las cuentas cuyo saldo indicado no coincide con sus movimientos aparecen primero, marcadas como Different. Los totales incluyen movimientos futuros, así que una diferencia puede deberse a la fecha de exportación. No se importa nada hasta que vuelvas atrás y elijas de nuevo el archivo.",
        alt: "La ventana Check balances muestra tres cuentas. Everyday Card está marcada como Different y las otras dos como Matches.",
      },
      "actual-budget-find-repeats": {
        task: "Encuentra pagos que quizá anotaste dos veces",
        workflow:
          "Abre una cuenta, quita las búsquedas y los filtros y elige Find possible duplicates en el menú de la cuenta. Los pagos o ingresos con el mismo beneficiario, fecha e importe aparecen uno debajo del otro. Lee las notas antes de borrar nada, porque dos entradas idénticas pueden ser reales. Repite la comprobación después de un cambio.",
        alt: "Everyday Card filtrada para mostrar tres pares de pagos iguales a un cine, una gasolinera y una tienda de alimentación.",
      },
      "mailcraft-split-inbox": {
        task: "Prueba pestañas separadas en la bandeja de ejemplo de MailCraft",
        workflow:
          "En la bandeja de ejemplo, abre el menú By Date y elige Split inbox. Cambia entre Direct y Lists sobre los mensajes. Pulsa Esc para volver a ver juntos todos los mensajes de ejemplo sin moverlos.",
        alt: "Bandeja de entrada de ejemplo de MailCraft en la pestaña Direct, con mensajes de compañeros y sin boletines.",
        detailAlt:
          "La misma bandeja en la pestaña Lists, con boletines y avisos automáticos.",
      },
      "figcraft-swatch-pinning": {
        task: "Ten los colores de tu marca a un clic",
        workflow:
          "Selecciona una capa y abre su selector de color de Fill. Haz clic derecho en una muestra y elige Pin swatch. Las muestras fijadas pasan al principio y ganan un contorno, como las de color verde azulado, índigo y rojo de aquí. Haz clic en cualquier muestra para aplicarla. Para dejar de fijar una, haz clic derecho en ella y elige Unpin swatch.",
        alt: "Un selector de color con tres muestras fijadas y con contorno al principio de la cuadrícula, y el menú Pin swatch abierto.",
      },
      "figcraft-export-presets": {
        task: "Exporta un póster en tres tamaños PNG",
        workflow:
          "Selecciona Festival poster y haz clic en + junto a Export. Abre Presets y elige PNG 1x, 2x, 3x. Obtienes tres filas, con los sufijos @2x y @3x en los tamaños mayores. Haz clic en Export Festival poster. Para quitar el conjunto, vuelve a elegir su entrada marcada, o deshaz tu última elección.",
        alt: "Un póster de festival seleccionado, con filas de exportación PNG a 1x, 2x y 3x bajo un botón Presets cerrado.",
      },
      "code-server-modern-workbench": {
        task: "Pregunta por una función sin salir de ella",
        workflow:
          "Resalta las líneas 24–27 de welcome.ts y pulsa Cmd+K, o Ctrl+K en Windows y Linux. Escribe tu pregunta, comprueba la etiqueta @welcome.ts:24-27 y pulsa Return. El panel Agents se abre con tu pregunta ya escrita, lista para que la envíes. Esc cierra el cuadro.",
        alt: "Un cuadro de preguntas sobre una función resaltada, con la etiqueta @welcome.ts:24-27.",
      },
      "excalidraw-select-branch": {
        task: "Mueve una rama de un diagrama de pipeline de lanzamiento",
        workflow:
          "Haz clic derecho en Staging Build y elige Seleccionar rama. Quedan seleccionados juntos Staging Build, Canary 10%, Prod Release y las flechas que los unen. Arrastra la rama a un espacio libre y la rama Preview Deploy permanece en su sitio mientras la flecha desde CI Checks sigue conectada. También puedes cambiar el color de la selección, deshacer el movimiento o hacer clic en una zona vacía del lienzo para anularla.",
        alt: "Un diagrama de flujo CI/CD Release Pipeline en Excalidraw con Staging Build, Canary 10%, Prod Release y sus flechas conectoras seleccionados y movidos juntos como una sola rama debajo de la rama Preview Deploy.",
      },
      "excalidraw-insert-equation": {
        task: "Pon la fórmula de la desviación estándar en una pizarra",
        workflow:
          "Abre Más herramientas en la barra de herramientas y elige Equation. Sustituye el ejemplo del cuadro LaTeX por el texto de muestra de más abajo. Cuando aparezca la vista previa, pulsa Enter. La fórmula llega a la pizarra con σ, una raíz cuadrada larga y un sumatorio que va de i = 1 a N. Para cerrar el cuadro sin añadir nada, haz clic en Cancelar.",
        alt: "Una pizarra oscura de Excalidraw titulada Population standard deviation, con la fórmula de sigma y su raíz cuadrada compuesta en grande bajo una pregunta en azul sobre puntuaciones.",
      },
      "squoosh-crop-freely": {
        task: "Recorta la foto de una montaña hasta su arista",
        workflow:
          "En el panel Edit, haz clic en Crop. Arrastra las esquinas y los bordes del marco para ajustarlo a la arista, o arrastra por dentro para moverlo. Si arrastras por fuera, dibujas un marco nuevo. Fíjate en el tamaño que aparece debajo, como 640 × 440 px. Haz clic en Apply para recortar los dos lados o pulsa Escape para dejar la foto como estaba. Para recuperar la foto entera, vuelve a hacer clic en Crop y después en Reset y Apply.",
        alt: "La foto de una montaña en Squoosh, recortada a una parte de su arista, con 640 × 440 junto a Crop en el panel Edit.",
      },
      "photocraft-keep-the-warp": {
        task: "Sustituir una imagen deformada conservando su curva",
        workflow:
          "Abre el PSD, selecciona el objeto inteligente deformado y elige Sustituir contenido. Elige la nueva imagen y sigue la misma curva. Deshacer devuelve la imagen anterior y Rehacer la nueva. Guarda el PSD y ábrelo de nuevo: la curva sigue ahí. La onda de este ejemplo usa una malla de deformación de 4×2.",
        alt: "En PhotoCraft, una nebulosa verde y dorada sigue la misma onda tras Sustituir contenido en un objeto inteligente deformado.",
        beforeAlt:
          "Sin el mod, la nueva nebulosa de la capa Sheet queda plana.",
      },
      "photocraft-smooth-brush": {
        task: "Dibuja curvas rápidas con menos esquinas visibles",
        workflow:
          "Traza una curva rápida con un pincel pequeño y deshaz el trazo. Repite el mismo recorrido con y sin el mod. Con el mod, las curvas se veían más redondeadas.",
        alt: "En PhotoCraft, un floreo cursivo negro dibujado rápidamente con un pincel pequeño sobre el cielo de la foto del faro de Montara. Con Smooth brush la curva queda más redondeada.",
        beforeAlt:
          "En PhotoCraft sin Smooth brush, el mismo floreo negro muestra esquinas donde se unen las posiciones del ratón.",
      },
      "photocraft-turbo": {
        task: "Abre PSD, exporta PNG y cambia el tamaño más rápido",
        workflow:
          "Acelera la apertura de PSD con capas, la composición de capas, la exportación PNG y el cambio de tamaño bicúbico. El gráfico usa otra imagen. Turbo reutiliza filas de píxeles idénticas, así que los patrones repetidos se benefician más que la mayoría de las fotos.",
        alt: "Cambio de tamaño de una foto de 44 MP en Chrome. PhotoCraft tardó 2,29 s y Turbo 1,06 s.",
        detailAlt:
          "Patrón repetido, PhotoCraft y Turbo en segundos. Abrir PSD 1,75 y 0,73, exportar PNG 2,04 y 0,53, cambiar tamaño 2,22 y 0,51.",
        actionAlt:
          "Opción Bicúbica en Tamaño de imagen con proporciones vinculadas a 3840 × 2880 píxeles.",
      },
      "photocraft-check-fringes": {
        task: "Encuentra halos alrededor de un recorte",
        workflow:
          "En Select and Mask, marca Check fringes en View Mode. Este recorte de una costa indica «24 light · 0 dark halo regions». Haz clic en «Light halo · 1140 px» en la lista para ampliar ese borde. Desmarca Check fringes para volver a la vista anterior. La comprobación no modifica ningún píxel.",
        alt: "Select and Mask en PhotoCraft con Check fringes activado: el recorte de una cámara sobre un fondo oscuro, las zonas con halo enmarcadas en cian y magenta, y la lista de regiones.",
      },
      "lightcraft-focus-peaking": {
        task: "Comprueba qué detalles han salido nítidos",
        workflow:
          "Abre una foto en Loupe y elige View → Loupe Overlay → Focus Peaking. Las marcas de color ámbar recorren los bordes más nítidos de los árboles y los reflejos del agua, mientras que las zonas más suaves quedan sin marcar. Pulsa Esc para desactivarlas. La foto y sus ediciones no cambian.",
        alt: "Una foto de paisaje en LightCraft con árboles de hoja perenne reflejados en un lago y marcas de enfoque de color ámbar en los bordes de los árboles y en los reflejos del agua.",
      },
      "lightcraft-blink-compare": {
        task: "Alterna entre dos versiones de la foto de una montaña",
        workflow:
          "Con dos fotos seleccionadas, elige View → Compare y después View → Before/After → Blink Compare. Las dos se van turnando en el mismo sitio y una etiqueta indica cuál se está viendo, en este caso «Candidate · Matterhorn.png». Fíjate en si la arista y las nubes se mueven. Pulsa Esc para volver a la vista en paralelo. El parpadeo no puntúa ni edita nada.",
        alt: "LightCraft muestra una foto de una flor morada en un único panel, con la etiqueta Candidate · LC01249.JPG, sobre una tira de miniaturas con dos versiones de esa foto.",
      },
      "vectorcraft-compare-gaps": {
        task: "Encuentra la única insignia descolocada de una fila",
        workflow:
          "Selecciona las seis insignias de la fila central y elige Object → Align → Compare Gaps. Una banda naranja rellena el espacio ancho, con la etiqueta «Gap 48 px, typical 24 px», y la barra de estado lo sitúa en el hueco 4 de 5. Pulsa Esc para quitar la banda. Tus formas y la selección se quedan como estaban.",
        alt: "Seis fichas de colores seleccionadas en fila en VectorCraft, con una banda naranja en un espacio ancho y la etiqueta Gap 48 px, typical 24 px.",
      },
      "vectorcraft-flag-fractional-edges": {
        task: "Detecta bordes de medio píxel antes de exportar un PNG",
        workflow:
          "Sin nada seleccionado, elige File → Export → Flag Fractional Edges para revisar todo el dibujo. Aquí la barra de estado indica «3 objects have fractional edges at 1x». Pasa el cursor por encima para ver la lista. Las etiquetas describen cada problema, como «Cafe: left, right 0.5 px». Nada se mueve. Pulsa Esc para borrar las marcas.",
        alt: "Tres filas de insignias de iconos de colores en VectorCraft, tres de ellas con contornos naranjas discontinuos y etiquetas que indican los bordes fraccionarios.",
      },
      "squoosh-presets": {
        task: "Reduce el peso de una foto para el banner de una web",
        workflow:
          "Abre una foto y elige Web hero en el menú que está junto a Compress. Squoosh cambia a AVIF con calidad 48, y esta foto de un faro de 2,85 MB baja a 212 kB. Avatar usa WebP con calidad 80 y la deja en 406 kB. Arrastra el divisor sobre los árboles para comparar el detalle. Si mueves el control Quality, el menú cambia a Custom.",
        alt: "Una foto de un panda rojo en Squoosh con la receta Web hero seleccionada, AVIF con calidad 48 y un archivo un 82 % más pequeño que el original.",
      },
      "openpencil-preview-breakpoints": {
        task: "Comprueba cómo queda una página de tienda en un móvil",
        workflow:
          "Selecciona el marco que contiene la página y elige View → Preview breakpoints. La página de la tienda aparece a 390, 768 y 1280 píxeles. Sus cuatro productos comparten una fila en el escritorio, forman dos filas en la tableta y se apilan en una columna en el móvil. Revisa los botones Add to bag en cada ancho y después pulsa Escape para volver a editar.",
        alt: "Una página de pago mostrada en paralelo con los anchos de móvil, tableta y escritorio: 390, 768 y 1280 píxeles.",
      },
      "excalidraw-code-window": {
        task: "Muestra una función junto a tu diagrama",
        workflow:
          "Haz clic en el botón de ventana de código de la barra de herramientas. Aparece una ventana oscura con código de ejemplo en un espacio libre del lienzo, aquí debajo de Auth Middleware en el diagrama API Request Pipeline. Haz doble clic en el código, selecciónalo todo y reemplázalo por tu propia función, como verifyToken. Pulsa Escape para terminar y ver los colores de sintaxis. Para quitar la ventana, selecciónala y pulsa Supr.",
        alt: "Un diagrama API Request Pipeline en Excalidraw con Client Request, Rate Limiter, Auth Middleware y Orders API sobre una ventana de código oscura de TypeScript con la función verifyToken.",
      },
      "photocraft-history-wipe": {
        task: "Compara una edición con la foto original",
        workflow:
          "Abre el panel History. La lista de arriba empieza en la instantánea del momento en que abriste el archivo. Haz clic en Pin Wipe. El lado izquierdo muestra el póster original en verde azulado y amarillo, y el derecho lo muestra en blanco y negro. Arrastra el tirador sobre el título para comparar las letras. Pulsa Escape para cerrar la comparación y conservar tus cambios.",
        alt: "Un póster de una película de surf en PhotoCraft, dividido por un separador: el original en verde azulado y amarillo a la izquierda, y la edición en blanco y negro a la derecha.",
      },
      "excalidraw-slides": {
        task: "Presenta el lanzamiento de un producto desde tu pizarra",
        workflow:
          "Dibuja un marco alrededor de cada parte del lienzo que quieras mostrar. Elige Present frames en el menú, o pulsa Alt+P (Option+P en un Mac), y pasa de un marco a otro con las teclas de flecha o las flechas de la esquina. Este recorrido de lanzamiento tiene tres marcos y avanza desde Q2 Launch Roadmap y Release Architecture hasta Rollout Gates en 3 / 3. Para empezar en una diapositiva concreta, selecciona antes su marco. Pulsa Escape para volver al lienzo.",
        alt: "La tercera de tres diapositivas muestra Rollout Gates con los pasos 10% Canary, 50% Cohort y 100% GA y el contador 3 / 3 en la esquina.",
      },
      "photocraft-darkroom": {
        task: "Céntrate en los colores de una foto",
        workflow:
          "En Darkroom Layout, usa la propia fotografía para juzgar un ajuste de color. Elige un intervalo en Color & Tone y mueve el control de saturación poco a poco. Vigila las sombras de la montaña y el cielo para que un azul más intenso no borre el detalle de las rocas.",
        alt: "Un lago de montaña ocupa el lienzo de PhotoCraft entre los paneles Layers y Color Adjustments.",
      },
      "appflowy-export-markdown": {
        task: "Exporta una carpeta de notas como Markdown",
        workflow:
          "Abre el menú junto a una página o un espacio y elige Export Markdown. Elige un destino para la carpeta nueva y abre uno de los archivos en un editor de texto para comprobar los títulos, las listas y los bloques de código. Para todo el espacio de trabajo, empieza en Settings en Manage data. Las bases de datos y los archivos adjuntos se quedan en AppFlowy.",
        alt: "El comando Export Markdown junto a un plan de lanzamiento con una lista de comprobación y una tabla.",
        detailAlt:
          "Junto al árbol de archivos Markdown, Release plan.md muestra la lista de comprobación, la tabla de despliegue y el bloque de código exportados.",
        link: "Usuarios de AppFlowy sobre cómo exportar una colección de notas",
      },
      "dbeaver-copy-mermaid": {
        task: "Copia un diagrama de base de datos en un README",
        workflow:
          "Selecciona las tablas relacionadas en el explorador de bases de datos de DBeaver, haz clic con el botón derecho y elige Copy Mermaid. Compara el diagrama con el Markdown generado antes de pegarlo en tu README. Cuando cambie una columna, puedes editar el diagrama como texto junto al código.",
        alt: "Equipos, proyectos e hitos conectados por claves externas junto al origen de Mermaid.",
        detailAlt:
          "DBeaver muestra el diagrama de clientes, pedidos y recibos junto al código Mermaid y confirma la copia en el portapapeles.",
        link: "Una petición de diagramas de Mermaid en DBeaver",
      },
      "excalidraw-highlight-words": {
        task: "Resalta parte de un párrafo",
        workflow:
          "Haz doble clic en un cuadro de texto y selecciona solo las palabras que quieres marcar, como «before Friday deploy» o «Session Cache». Elige un color en Highlight en el panel izquierdo. Si cambia la fecha límite, edita la frase en el mismo sitio. Haz clic dentro del resaltado para cambiar o quitar su color sin mover el resto del párrafo.",
        alt: "En un diagrama Auth & Session Architecture en Excalidraw, las palabras «before Friday deploy» están resaltadas en amarillo y «Session Cache» en verde dentro de una misma nota.",
        link: "Por qué los usuarios de Excalidraw querían un resaltado por palabra",
      },
      "excalidraw-run-diagram": {
        task: "Seguir la subida de una foto paso a paso",
        workflow:
          "Haz clic en Originals y pulsa el botón de reproducción que aparece al lado. Un pulso recorre las flechas, se divide en Upload topic y llega a Gallery y Photo index. Arrastra la punta de la flecha de Gallery a Review y vuelve a pulsar el botón. Esta vez el pulso llega a Review en lugar de a Gallery. Pulsa Escape para detenerlo antes.",
        alt: "En Excalidraw, un diagrama de subida de fotos se reproduce paso a paso. Se arrastra una flecha de Gallery a Review y el diagrama vuelve a reproducirse por el nuevo camino.",
      },
      "excalidraw-paste-table": {
        task: "Pega celdas de una hoja de cálculo como tabla",
        workflow:
          "Copia un rango de una hoja de cálculo, incluida la fila de encabezado. Pégalo en el lienzo de Excalidraw y elige Table en el cuadro de diálogo de pegado. Aquí la tabla pegada muestra el responsable, la latencia y el estado de lanzamiento de cada servicio bajo API Release Readiness. Para cambiar un valor, haz doble clic en la celda y pulsa Enter para editar su texto.",
        alt: "Una pizarra API Release Readiness en Excalidraw con una tabla pegada que muestra Service, Owner, Latency y Status para Auth API, Billing Worker, Search Index y Webhook Queue.",
        detailAlt:
          "Un primer plano de la tabla API Release Readiness pegada en el lienzo de Excalidraw con Service, Owner, Latency y Status para Auth API, Billing Worker, Search Index y Webhook Queue.",
        link: "La petición de la comunidad de Excalidraw de tablas editables",
      },
      "figcraft-compare-gaps": {
        task: "Mide los espacios entre tarjetas",
        workflow:
          "Selecciona una fila de capas hermanas o el marco que las rodea y elige View → Compare gaps. Lee las distancias entre tarjetas vecinas. Aquí el último espacio mide 36 píxeles mientras los demás miden 24, así ves exactamente dónde la fila pierde su ritmo.",
        alt: "Cuatro tarjetas de producto con espacios de 24, 24 y 36 píxeles y la última distancia marcada en rojo.",
      },
      "figcraft-merge-shades": {
        task: "Unifica colores casi idénticos",
        workflow:
          "Selecciona el marco que quieres limpiar y elige Edit → Merge shades. FigCraft agrupa los colores similares y sugiere el tono más común de cada grupo. Elige otra muestra si tu sistema de diseño especifica una y revisa los grupos antes de fusionar.",
        alt: "Un panel financiero con grupos de muestras grises, moradas y verdes similares en el panel Merge shades.",
        link: "Cómo los diseñadores de Figma tratan los colores casi idénticos",
      },
      "figcraft-explode-layers": {
        task: "Seleccionar una capa oculta tras otra",
        workflow:
          "Inclina el marco actual y separa las capas. Selecciona la que queda a la vista entre ellas. El documento se mantiene intacto.",
        beforeAlt: "Las capas se superponen en la vista plana del marco.",
        alt: "El mismo marco inclinado en 3D con espacio entre las capas.",
      },
      "figcraft-simulate-colorblindness": {
        task: "Comprobar si una página tiene colores que se confunden",
        workflow:
          "Abre View → Color vision y elige Deuteranopia. Compara el botón y las fotos con el original. Si algo solo destaca por su color, añade una etiqueta o un icono. Vuelve a Normal para revisar la paleta original.",
        alt: "Una página de viajes en la vista previa de Deuteranopia, con el botón rojo y las flores rojas en tono oliva.",
        beforeAlt:
          "La misma página de viajes en modo Normal, con un botón rojo, un cielo rosado sobre el desierto y flores rojas y amarillas.",
        link: "Herramientas de visión del color usadas por diseñadores de Figma",
      },
      "figcraft-stress-test-text": {
        task: "Prueba las etiquetas de botones antes de traducir",
        workflow:
          "Selecciona un marco y elige Text → Stress test text. Aparece una copia temporal junto al original con etiquetas aproximadamente un 35% más largas. Compara los dos botones de pedido y busca letras cortadas o una segunda línea antes de decidir cuánto espacio dejar.",
        alt: "Una pantalla de pedido de café junto a una versión más larga con acentos cuyo título y texto del botón ya no caben.",
        link: "Cómo los equipos de diseño comprueban diseños en varios idiomas",
      },
      "zed-test-screenshot": {
        requires:
          "Solo para Mac con chip de Apple. Necesita las Command Line Tools de Apple, Rust, CMake, Node.js 22.18 o posterior y 16 GB libres. La primera instalación puede tardar 20 minutos. Los inicios de sesión y las claves de IA se guardan sin cifrar. Creado a partir del código fuente de Zed. Sin relación con Zed.",
        task: "Ver qué detectó una prueba de captura",
        workflow:
          "En un proyecto con Playwright y capturas de referencia guardadas, haz clic en el triángulo junto a una prueba. Si la página ha cambiado, la imagen aparece debajo de la línea que falló. Arrastra sobre ella para comparar o muestra solo los píxeles cambiados. Corrige la página y repite la prueba para que la imagen desaparezca.",
        beforeAlt:
          "Un archivo de prueba en Zed con la imagen de una tienda de lámparas debajo de la línea que falló. El botón Buy now aparece en el lado esperado y falta en el lado real.",
        alt: "La misma prueba solo con los píxeles cambiados. La forma del botón Buy now que falta destaca en rojo.",
        clipNote: "El vídeo está acelerado.",
      },
      "ghostty-tag-agent": {
        requires:
          "Solo para Mac con chip de Apple. Necesita Xcode 26 con la toolchain de Metal, Zig 0.17.0, gettext, Node.js 22.18 o posterior, 3 GB libres y Claude Code o Codex con la sesión iniciada.",
        task: "Cambiar un comando sugerido",
        workflow:
          "Con la línea de comandos vacía, escribe @claude o @codex y pregunta por el error. El agente te lo explica y deja un comando escrito. Pulsa Comando-R para pedir un cambio. No se ejecuta nada hasta que pulses Intro.",
        alt: "El terminal indica que el puerto 3000 está reservado. Claude ha escrito PORT=3001 npm run dev en la línea de comandos, con una breve explicación debajo.",
      },
      "ghostty-toggle-tabs": {
        task: "Vuelve a la última pestaña activa del terminal",
        workflow:
          "Con Agent-Native abierto y el acceso de Accesibilidad de macOS activado, visita dos pestañas en una ventana de Ghostty. Pulsa ⌘B para volver a la pestaña anterior, incluso mientras se ejecuta un flujo de registros. Púlsalo otra vez para regresar a tu shell. ⌘9 sigue seleccionando la pestaña más a la derecha.",
        alt: "El shell de la pestaña 9 vuelve a estar activo y los registros siguen abiertos en la pestaña 2.",
        beforeAlt:
          "La pestaña 2 de Ghostty muestra registros en tiempo real y la 9 contiene el shell.",
        link: "La petición de Ghostty de un atajo a la última pestaña activa",
      },
      "opendaw-strip-silence": {
        task: "Elimina el silencio entre frases vocales",
        workflow:
          "Haz clic con el botón derecho en una región de audio y elige Strip silence. Comprueba los espacios sombreados antes de aplicar la edición. Baja Threshold para conservar una sílaba suave, sube Min gap para conservar una respiración breve y ajusta Fade para suavizar los cortes. Las frases restantes quedan en tiempo con las demás pistas.",
        alt: "En openDAW, seis fragmentos de voz principal aparecen sobre las pistas continuas de coros, piano eléctrico, bajo y batería.",
        detailAlt:
          "Una forma de onda vocal dividida en seis frases con controles de threshold, gap y fade.",
        link: "Cómo los usuarios de Ableton cortan pausas de clips grabados",
      },
      "openpencil-merge-shades": {
        task: "Unifica tonos casi iguales en las formas seleccionadas",
        workflow:
          "Selecciona las formas y elige Edit → Merge shades. OpenPencil compara los rellenos y trazos sólidos visibles y usa el tono más frecuente de cada grupo. Si una diferencia sutil era intencional, deshaz la fusión en un paso.",
        alt: "Los seis fondos de iconos seleccionados en OpenPencil ahora tienen el mismo relleno gris (#404040).",
        detailAlt:
          "Tres muestras Harbor blue seleccionadas en OpenPencil, unificadas en un solo relleno 2563EB.",
        link: "Un debate de Figma sobre limpiar colores similares",
      },
      "openpencil-remap-fonts": {
        task: "Sustituye fuentes y asigna pesos faltantes",
        workflow:
          "Elige Text → Remap fonts y define el alcance como la selección o toda la página. Elige la tipografía nueva y comprueba las asignaciones de peso. Si le falta Semibold, prueba Medium en esa fila y deja Bold para los títulos. Revisa el número de capas afectadas antes de aplicar.",
        alt: "Una asignación de fuente de Inter a IBM Plex Sans con Semibold asignado a Medium en doce capas.",
        link: "Cómo los usuarios de Figma sustituyen fuentes en un diseño",
      },
      "openpencil-simulate-colorblindness": {
        task: "Previsualiza un diseño con otra visión del color",
        workflow:
          "Elige View → Color vision → Deuteranopia y fíjate en las partes de tu diseño que solo se distinguen por el color. Los rojos y los verdes pueden convertirse en tonos parecidos de oliva y marrón. Prueba también Protanopia y Tritanopia, y después elige Normal para recuperar los colores. La vista previa no toca los rellenos ni los trazos del documento.",
        alt: "Las dos líneas de pedidos mensuales se ven casi iguales al simular la deuteranopia.",
        beforeAlt:
          "El menú Color vision junto a un gráfico mensual de pedidos con series rojas y verdes.",
        link: "Un debate sobre vistas previas de visión del color en diseño",
      },
      "vscode-agent-workbench": {
        intro:
          "Ten el chat junto al código y consulta las sesiones de tus agentes en su propia ventana. El aspecto está pensado para temas oscuros. Con temas claros o de alto contraste, verás el aspecto estándar de VS Code.",
        requires:
          "Solo para Mac. Requiere Xcode Command Line Tools, Node.js 22.18 o posterior, Git y 12 GB libres. Para el chat necesitas tu propio agente y, en la mayoría de los casos, iniciar sesión. Antes de usar Start Over o editar un mensaje anterior, haz un commit de tu trabajo: VS Code puede deshacer los cambios del agente en los archivos y, con ellos, todo lo que hayas cambiado después en esos archivos. Para actualizar, cierra My Code, ejecuta npx an-mod@latest remove vscode-agent-workbench --repo vscode y después vuelve a ejecutar el comando de instalación.",
        task: "Preguntar por el código que estás leyendo",
        workflow:
          "Pulsa Comando-I para abrir el chat. Selecciona código y pulsa Comando-L para adjuntarlo. Pulsa Comando-E para cambiar entre el editor y la ventana Agents. El proyecto que se muestra es inventado.",
        alt: "El editor con un diseño oscuro y compacto y un proyecto inventado llamado tide-clock. Los archivos están a la izquierda, tide.ts en el centro y un chat vacío a la derecha.",
      },
      "vscode-code-move": {
        intro:
          "El código que pasa a otro archivo parece una gran eliminación y una gran adición. Míralo deslizarse a su nuevo sitio y luego lee lo que queda.",
        requires:
          "Solo para Mac. Requiere Xcode Command Line Tools, Node.js 22.18 o posterior, Git y 12 GB libres. La primera instalación tarda unos 5 minutos.",
        task: "Revisar código que pasó a otro archivo",
        workflow:
          "Abre un diff con varios archivos y pulsa Opción-F7. Las líneas movidas se pliegan en una fila en ambos archivos. Haz clic en el nombre de un archivo para ir al otro extremo. Las líneas que además se editaron siguen a la vista.",
        alt: "Una comparación en VS Code en la que una clase pasó a su propio archivo. El bloque se desliza del archivo antiguo al nuevo y se pliega en una fila que indica de dónde viene. Después vuelven las líneas.",
      },
      "vscode-pr-map": {
        intro:
          "Abre una pull request y mira cada archivo modificado como un recuadro, agrupado por carpeta. Cuanto mayor es el cambio, mayor es el recuadro.",
        requires:
          "Solo para Mac. Requiere Xcode Command Line Tools, Node.js 22.18 o posterior, y Git. Las pull requests privadas no se abren desde su dirección. En ese caso, compara las ramas en tu Mac.",
        task: "Orientarte en una pull request grande",
        workflow:
          "Elige Pull Request Map: Open Comparison en la paleta de comandos y pega la dirección de una pull request pública. Con la comparación abierta y Canvas desactivado, elige Pull Request Map: Toggle Map en la paleta. Haz clic en un recuadro para abrir su diff y pulsa Opción-Comando-R para marcar el archivo como revisado.",
        alt: "Un mapa de los 192 archivos modificados en una pull request de VS Code, agrupados por carpeta. Está elegido el nombre throwIfCanceled y los archivos que lo usan siguen iluminados. Uno de ellos se abre como diff y después vuelve el mapa.",
      },
      "vscode-peel-stack": {
        intro:
          "Mira una pila de pull requests como un solo diff y después lo que cambió cada una por separado.",
        requires:
          "Solo para Mac. Requiere Xcode Command Line Tools, Node.js 22.18 o posterior, y Git. Las pull requests privadas no se abren desde su dirección. En ese caso, compara las ramas en tu Mac.",
        task: "Revisar pull requests que dependen unas de otras",
        workflow:
          "Elige Git: Peel the Stack en la paleta de comandos y pega la dirección de una pull request pública de la pila. Pulsa Intro para ver el diff combinado. Tira de un número hacia la derecha y arrastra hacia abajo para recorrer las pull requests una a una.",
        alt: "Una lista de 21 pull requests de PyTorch se pliega en un solo diff combinado. El puntero saca el primer número y baja, y el diff muestra una pull request cada vez. Después vuelve a abrirse la lista.",
      },
      "vscode-canvas": {
        requires:
          "Solo para Mac. Requiere Xcode Command Line Tools, Node.js 22.18 o posterior, Git y 12 GB libres. La primera instalación tarda unos 5 minutos.",
        task: "Seguir una importación entre archivos abiertos",
        workflow:
          "Elige View → Appearance → Toggle Canvas. Sigue la línea hasta el archivo importado y edítalo en su tarjeta. Vuelve a elegir Toggle Canvas para regresar a las pestañas.",
        alt: "En VS Code, tres carteles de faros y tres archivos de código comparten un lienzo. Unas líneas unen index.html con los dos archivos que carga. La vista se acerca al cartel de Heceta Head y vuelve a alejarse.",
      },
      "openpencil-spacing-guides": {
        task: "Mide los espacios entre las formas de una fila",
        workflow:
          "Selecciona juntas las formas y elige View → Compare gaps o pulsa Alt+Shift+R. Lee las distancias en píxeles entre formas contiguas. Los espacios iguales llevan etiquetas grises y el que es distinto, una roja. Comprueba qué forma está fuera de lugar antes de moverla.",
        alt: "Cuatro cuadrados de colores seleccionados en fila, con etiquetas grises en dos espacios de 24 píxeles y una roja en uno de 40 píxeles.",
      },
      "openpencil-stress-test-text": {
        task: "Encuentra texto que desborda un diseño traducido",
        workflow:
          "Selecciona un marco y pulsa Alt+Shift+T. OpenPencil coloca una copia temporal a su derecha con texto más largo y con acentos. Comprueba el botón de prueba y revisa la lista de funciones en busca de líneas extra. Las etiquetas más largas simulan la expansión para que pruebes el diseño antes de que lleguen las traducciones.",
        alt: "Dos versiones de una tarjeta de suscripción con la etiqueta de prueba más larga cortada en el borde derecho.",
        link: "Cómo los equipos prueban traducciones más largas en un diseño",
      },
      "openslide-print-handouts": {
        task: "Imprime tres diapositivas por página con notas",
        workflow:
          "Abre Download y elige Print handouts. Cada página A4 combina tres miniaturas de diapositiva con ocho líneas pautadas por diapositiva. Guarda primero un PDF para comprobar las etiquetas pequeñas del gráfico y luego imprime copias para la sala. Una última página breve mantiene el mismo espacio para escribir.",
        alt: "Dos páginas de folletos con miniaturas de diapositivas a la izquierda y espacio pautado para notas a la derecha.",
        detailAlt:
          "La opción «Print handouts» aparece resaltada en el menú de exportación de Open Slide, sobre la presentación «Papercut Zine Fest 2027».",
        link: "Usuarios de PowerPoint sobre dejar espacio para notas manuscritas",
      },
      "pdfcraft-find-duplicates": {
        task: "Revisar páginas repetidas",
        workflow:
          "Elige Edit → Pages → Find duplicate pages. Revisa las coincidencias y desmarca las que quieras conservar antes de borrar.",
        alt: "Una guía de viaje con una foto de una costa rocosa.",
      },
      "photocraft-layer-names": {
        task: "Renombrar varias capas",
        workflow:
          "Selecciona las capas y elige Layer → Find and Replace Layer Names. Deja vacío el reemplazo para eliminar el texto buscado.",
        alt: "Cartel de la costa con cinco nombres que empiezan por Spring.",
      },
      "openpencil-copy-all-text": {
        task: "Reunir el texto para revisarlo",
        workflow:
          "Haz clic derecho en la selección y elige Copy/Paste as → Copy all text.",
        alt: "Tarjeta de ferry con hora de salida y botón de reserva.",
      },
      "pdfcraft-find-blanks": {
        task: "Encuentra los reversos en blanco en un escaneo PDF a doble cara",
        workflow:
          "Elige Edit → Pages → Find blank pages. PDFCraft comprueba el escaneo localmente y selecciona las páginas probablemente en blanco. Revisa las miniaturas seleccionadas en busca de firmas tenues, marcas de lápiz o un párrafo final breve. Deselecciona las páginas que debes conservar antes de borrar el resto juntas.",
        alt: "PDFCraft muestra un pedido de ejemplo junto a una página escaneada en blanco. En el panel de miniaturas están seleccionadas las páginas 2, 4 y 6.",
        detailAlt:
          "El comando Find blank pages en el menú de miniaturas de páginas PDF.",
        link: "Cómo los usuarios de Acrobat tratan las páginas en blanco en escaneos",
      },
      "photocraft-separate-texture": {
        task: "Separa la textura del tono con separación de frecuencias",
        workflow:
          "Selecciona una capa de píxeles visible en una foto RGB de 8-bit y elige Image → Separate texture. En la vista previa Tone, aumenta Radius hasta que desaparezca el detalle fino pero los bordes grandes sigan nítidos. Cambia a Texture para comprobar el detalle, aplica y retoca las dos capas por separado.",
        alt: "Un primer plano de cáscara de naranja con la vista previa Tone y un radio de separación de tres píxeles.",
        detailAlt:
          "PhotoCraft muestra la foto de los cítricos con las capas «Texture» y «Tone» del grupo «Frequency Separation» sobre el fondo original.",
        link: "Retocadores que debaten la separación de frecuencias en Photoshop",
      },
      "excalidraw-tidy-diagram": {
        task: "Ordenar un diagrama de flujo enredado",
        workflow:
          "Selecciona las formas y las flechas, haz clic derecho en una forma y elige Tidy diagram. Las ramas quedan alineadas una junto a la otra y las flechas siguen conectadas. Las formas bloqueadas no se mueven. Deshacer restaura la distribución original.",
        beforeAlt:
          "Las flechas se cruzan entre los recuadros de un diagrama de subida de fotos y algunas pasan por detrás de otros.",
        alt: "El mismo diagrama en cuatro filas. Las flechas van de arriba abajo sin cruzarse.",
      },
      "svgedit-merge-shades": {
        task: "Unificar colores de relleno casi idénticos en un SVG",
        workflow:
          "Elige Merge shades en el menú de SVG-Edit. Revisa la vista previa y desmarca los rellenos sólidos que quieras mantener separados. Pulsa Merge para aplicar los grupos marcados o Esc para cancelar. Con Deshacer recuperas todos los tonos en un paso.",
        alt: "El cuadro Merge shades de SVG-Edit agrupa cinco formas de tres azules parecidos.",
      },
      "squoosh-limit-size": {
        task: "Comprime un JPEG para ajustarlo a un límite de tamaño",
        workflow:
          "Elige MozJPEG, escribe 50 KB en Limit size y pulsa Fit. Arrastra el separador sobre los pétalos para comprobar los detalles. Si el archivo supera el límite incluso con la calidad mínima, reduce las dimensiones y vuelve a intentarlo.",
        alt: "Squoosh muestra el separador sobre un panda rojo y el campo Limit size.",
      },
      "univer-compare-sheets": {
        task: "Compara dos versiones de una hoja de cálculo",
        workflow:
          "Haz clic con el botón derecho en la pestaña de la hoja original, elige Compare sheets y selecciona la hoja revisada. Usa un identificador estable como un código de producto para emparejar filas. En la hoja de comparación, revisa los precios cambiados por separado de los elementos añadidos o eliminados para que un presupuesto reordenado sea más fácil de revisar.",
        alt: "Una hoja de comparación con precios antiguos y nuevos, diferencias y filas añadidas y eliminadas con código de colores.",
        link: "Un usuario de Excel que compara presupuestos revisados",
      },
      "univer-formula-auditor": {
        task: "Rastrea una fórmula hasta sus entradas",
        workflow:
          "Selecciona el total y elige Formulas → Audit formulas. Lee los valores intermedios en la barra lateral para encontrar el primer resultado inesperado. Sigue Precedents para ver qué celdas alimentan la fórmula y comprueba Dependents para ver qué otros totales afectaría una corrección.",
        alt: "Una previsión de ventas con las celdas usadas en un cálculo resaltadas junto a la fórmula y su resultado.",
        detailAlt:
          "Univer vincula la fórmula de la reserva para imprevistos de F9 con los subtotales del proyecto y una tasa del 7,5 %. El presupuesto total aparece resaltado porque depende de F9.",
      },
      "univer-match-names": {
        task: "Empareja nombres de empresas en dos listas",
        workflow:
          "Selecciona la primera lista, haz clic con el botón derecho y elige Match names. Elige el segundo intervalo y comprueba si la primera fila contiene encabezados. Revisa los pares dudosos antes de fiarte de los resultados. Una variación ortográfica puede referirse a la misma empresa, pero dos nombres similares también pueden ser cuentas separadas.",
        alt: "La nueva hoja distingue coincidencias claras, posibles coincidencias y nombres sin pareja.",
        beforeAlt:
          "Cuentas de facturación y CRM junto a puntuaciones de coincidencia y un conteo de pares que necesitan revisión.",
        link: "Un debate de Excel sobre emparejar nombres inconsistentes",
      },
      "univer-split-rows": {
        task: "Divide una lista en una celda en filas separadas",
        workflow:
          "Selecciona la columna de la lista de invitados, haz clic con el botón derecho y elige Split rows. Las comas, los puntos y coma y los saltos de línea separan los nombres. Pon un nombre como “Lee, Kim” entre comillas dobles para mantenerlo junto. La hoja nueva repite el evento, la hora y la sala para cada invitado.",
        alt: "Una fila por invitado con la fecha, la hora y la sala del evento repetidas junto a cada nombre.",
        link: "Un usuario de Excel que convierte listas de asistentes en filas",
      },
      "univer-unpivot-columns": {
        task: "Traslada columnas mensuales a filas",
        workflow:
          "Selecciona la tabla y elige Unpivot columns en el menú contextual. Mantén Item como identificador, comprueba la vista previa en directo y haz clic en Create sheet. Cada mes tiene ahora su propia fila con Item, Date y Value en una hoja nueva, y la original no cambia.",
        alt: "En la hoja nueva, cada artículo tiene una fila por mes con las columnas Item, Date y Value.",
        beforeAlt:
          "Columnas mensuales junto al panel Unpivot columns con su vista previa.",
        link: "Un debate de Excel sobre convertir informes mensuales en filas",
      },
      "zed-compare-syntax": {
        task: "Lee un diff de código sin ruido de formato",
        workflow:
          "Abre un archivo con cambios locales y ejecuta Compare syntax desde el ejecutor de tareas de Zed o pulsa ⌥⇧⌘D. Revisa los cambios frente a Git HEAD. Un cálculo cambiado destaca incluso después de que un formateador haya reorganizado todo el archivo. La tarea usa Difftastic cuando está instalado.",
        alt: "Zed destaca el cambio de North a South en ferry-a.ts. Las horas de salida siguen iguales.",
        detailAlt:
          "Tras ignorar 57 líneas con cambios de formato, Zed indica que no ha cambiado la sintaxis de pricing.ts.",
        link: "Usuarios de Zed que piden compatibilidad con Difftastic",
      },
      "zed-open-workspace": {
        task: "Abre un espacio de trabajo de VS Code en Zed",
        workflow:
          "Ejecuta Open workspace desde el ejecutor de tareas de Zed o pulsa ⌥⇧⌘O. Elige un archivo .code-workspace para abrir sus carpetas locales en una ventana. Expande cada raíz de proyecto en la barra lateral para comprobar que la API, la biblioteca compartida y el cliente web están presentes.",
        alt: "Un árbol de proyecto de Zed con varias carpetas locales abiertas junto a un editor de TypeScript.",
        link: "La petición de Zed de compatibilidad con .code-workspace",
      },
      "rscode-pr-map": {
        task: "Revisar un pull request o rama como un mapa visual",
        workflow:
          "Abre un proyecto de confianza en RSCode. Pulsa ⌃⌘M (o ejecuta Pull Request Map: Open Comparison) y elige un rango de Git local, los cambios del árbol de trabajo o una URL pública de GitHub. Haz clic en cualquier mosaico para abrir el diff nativo en RSCode y marca archivos revisados con ⌥⌘R.",
        alt: "Mapa de Pull Request en RSCode con archivos TypeScript agrupados por carpeta, recuentos de líneas y notas locales.",
        detailAlt:
          "Mapa de Pull Request en modo claro dentro de RSCode con mosaicos por carpeta e inspector lateral.",
      },
      "rscode-peel-stack": {
        task: "Inspeccionar una pila de commits o ramas capa por capa",
        workflow:
          "Abre un proyecto de confianza en RSCode. Pulsa ⌃⌘K (o ejecuta Peel the Stack: Open Stack) y elige un rango de commits o una cadena de ramas. Empieza en All para ver el diff combinado y usa las flechas arriba y abajo para aislar cualquier capa.",
        alt: "Desplegar la pila en RSCode con la capa 2 seleccionada y un aviso de edición posterior en la capa 3.",
        detailAlt:
          "Desplegar la pila en modo claro dentro de RSCode con capas numeradas a la izquierda y fragmentos de diff a la derecha.",
      },
      "zen-snooze-tabs": {
        task: "Recupera una pestaña del navegador mañana",
        workflow:
          "Abre Snooze tabs en la página que quieres volver a visitar. Elige Tomorrow 9 AM o define una hora personalizada. La pestaña sale del espacio de trabajo hasta que llega su momento. Si la necesitas antes, busca la página en la lista pospuesta y elige Wake now.",
        alt: "Un artículo de viajes con opciones para mañana, la próxima semana o una hora personalizada y una acción Wake now.",
        link: "El enfoque de un usuario de Zen para posponer pestañas",
      },
      "vscode-live-component": {
        intro:
          "Mira tu componente de React justo debajo de su línea de código. Arrastra un número y cambia al instante.",
        requires:
          "Solo para Mac. Requiere Xcode Command Line Tools, Node.js 22.18 o posterior, Git y 12 GB libres. La primera instalación tarda unos 5 minutos. Funciona con proyectos de React que usan Vite.",
        task: "Ajustar un valor en una etiqueta JSX",
        workflow:
          "Inicia el servidor de componentes en un proyecto de Vite de confianza. Coloca el cursor en una etiqueta JSX y elige Toggle Live Component. Mantén pulsada la tecla Comando y arrastra un número hacia un lado. Basta con deshacer una vez para recuperar el valor inicial.",
        beforeAlt: "Una etiqueta JSX con un valor numérico en el editor.",
        alt: "El componente de React se muestra justo debajo de la etiqueta.",
      },
      "code-server-vertical-tabs": {
        task: "Encuentra un editor abierto en una lista vertical de pestañas",
        workflow:
          "Abre la vista Tabs en la barra lateral y escribe parte de un nombre de archivo, como .test, en Filter open tabs. En la lista solo quedan los archivos que coinciden, como cart.test.ts y tax.test.ts. Selecciona una entrada para ir a ese archivo.",
        alt: "Una lista vertical de archivos de TypeScript abiertos, filtrada a cart.test.ts y tax.test.ts, junto al archivo activo.",
        detailAlt:
          "La barra lateral «Tabs» agrupa seis archivos por panel del editor. Los archivos orbit.ts y planets.ts están abiertos uno junto al otro.",
      },
      "excalidraw-export-grid": {
        task: "Exportar un dibujo con la cuadrícula",
        workflow:
          "Abre Export image y activa Include grid. Comprueba tus formas con las líneas de la cuadrícula en la vista previa y guarda el dibujo como PNG o SVG. También puedes copiar el PNG directamente en un documento. El fondo y el modo oscuro se ajustan por separado.",
        alt: "Un rectángulo redondeado y una elipse en la vista previa de exportación de Excalidraw con la cuadrícula activada.",
        link: "Por qué los usuarios de Excalidraw piden exportar la cuadrícula",
      },
    },
    listing: {
      drawio: {
        features: {
          "0": "Bibliotecas de formas para diagramas de flujo y redes",
          "1": "Conectores que siguen a las formas cuando las mueves",
          "2": "Varias páginas en un mismo diagrama",
          "3": "Importa desde Visio (.vsdx)",
          "4": "Exporta a PNG, SVG y PDF",
        },
      },
      handy: {
        overview:
          "Pulsa un atajo, habla y Handy pega tus palabras donde estés escribiendo. El modelo de voz se ejecuta en tu ordenador.\n\nGet instala Handy en Macs con Apple silicon. Handy pide acceso al micrófono y a accesibilidad, y descarga el modelo de voz que elijas antes del primer dictado.\n\nLos fragmentos de voz y el formato hablado trabajan sobre una copia del texto que pegas desde el historial de Handy. Los fragmentos sustituyen una frase guardada. El formato convierte “new line” y “new paragraph” en saltos. Ninguno cambia lo que Handy escribe mientras dictas.",
        features: {
          "0": "Dicta en la app en la que estás escribiendo",
          "1": "Elige un modelo de voz local",
          "2": "Copia una transcripción reciente del historial",
        },
      },
      openwhispr: {
        overview:
          "Dicta directamente en la aplicación en la que escribes o convierte una grabación en texto. Elige un modelo de reconocimiento de voz local para que el audio se quede en tu ordenador o conecta un servicio en la nube.\n\n«Get» instala OpenWhispr en los Mac con chip de Apple. El vídeo muestra la aplicación para Linux.\n\nCuando transcribimos una grabación corta con Ribbon, el subtítulo exportado en formato SRT solo cubría los tres primeros segundos.",
        features: {
          "0": "Dictar una nota",
          "1": "Importar archivos de audio",
          "2": "Exportar texto y subtítulos SRT",
        },
      },
      yogurt: {
        overview:
          "Yogurt transcribe las llamadas y prepara un resumen sin que se una un bot a la reunión. Comprueba los nombres y los plazos en la transcripción antes de compartir el resumen.\n\nPuedes instalar Yogurt en un Mac con chip de Apple y macOS 14.4 o posterior. Al abrir la app por primera vez, se descargan varios gigabytes de modelos. Las capturas muestran la versión para Linux.",
        features: {
          "0": "Importa notas de Granola",
          "1": "Busca en las transcripciones",
          "2": "Revisa los próximos pasos",
        },
      },
      meetily: {
        overview:
          "Meetily Community requiere un Apple silicon Mac. Cuando haces clic en Get, Desktop pide confirmación antes de descargar la app (48.1 MB) de Zackriya Solutions y cinco archivos de modelo (3.41 GB en total) de Hugging Face. Parakeet transcribe las grabaciones y Qwen crea resúmenes en tu Mac.\n\nPara una grabación en Downloads o en Desktop, abre primero Meetily. En Agent-Native, elige “Copy recording to Meetily” y luego importa la copia en Meetily.\n\nComprueba los nombres y los plazos en la transcripción antes de compartir tus notas. Las imágenes muestran la edición para Linux.",
        features: {
          "0": "Transcribir reuniones grabadas",
          "1": "Buscar en la transcripción",
          "2": "Resumir una llamada localmente",
        },
      },
      hex: {
        overview:
          "Dicta un mensaje o un borrador en un Mac con Apple silicon que ejecute macOS 15 o posterior.\n\nEn nuestro Mac, Hex descargó automáticamente unos 733 MB de archivos de modelos de voz la primera vez que lo abrimos. La aplicación de 49.8 MB es aparte. Cuando los modelos están listos, puedes dictar sin conexión.",
        features: {
          "0": "Pega el texto dictado en el cursor",
          "1": "Elimina las palabras de relleno",
          "2": "Añade nombres a tu vocabulario",
        },
      },
      opendesign: {
        overview:
          "Revisa un prototipo en una versión local de OpenDesign y deja preguntas en cada elemento.",
        features: {
          "0": "Inspeccionar el código",
          "1": "Fijar comentarios en los elementos",
          "2": "Explorar plantillas de diseño",
        },
      },
      pireel: {
        overview:
          "Recorta y organiza clips en una línea de tiempo, añade subtítulos a mano al primer clip de vídeo y exporta un MP4. Esta versión no incluye IA alojada ni transcripción automática.",
        features: {
          "0": "Importar clips de vídeo",
          "1": "Editar el texto de los subtítulos",
          "2": "Exportar un MP4",
        },
      },
      presenton: {
        overview:
          "Crea diapositivas a mano o con un modelo que configures en esta versión local de Presenton.",
        features: {
          "0": "Editar el texto",
          "1": "Cambiar la distribución",
          "2": "Revisar el esquema",
        },
      },
      lightcraft: {
        overview:
          "LightCraft es una alternativa gratuita y de código abierto a Lightroom para ordenar una sesión y editar fotos sin modificar los originales. Amplía dos tomas a la vez o alterna entre ellas con el mod opcional Comparación parpadeante para ver cuál es más nítida. Puedes guardar tus elegidas en una hoja de contactos en PDF con los nombres de archivo, lista para imprimir.\n\nUsa la aplicación para Mac para importar un catálogo de Lightroom Classic. Las colecciones inteligentes se convierten en álbumes normales.",
      },
    },
    modNames: {
      "photocraft-clean-cutout": "Recorte limpio",
      "lightcraft-darkroom": "Tema Darkroom",
      "figcraft-pdf-page-order": "Orden de páginas del PDF",
      "thread-notifications": "Notificaciones por hilo",
      "thread-compaction": "Modo de compactación de hilos",
      captains: "Captains",
      foyer: "Foyer",
      "foyer-fleet": "Foyer Fleet",
      "foyer-activity": "Actividad en vivo",
      "j3-code": "J3 Code",
      "workspace-panel": "Panel de espacio de trabajo",
      "image-switcher": "Selector de imágenes",
      "excalidraw-run-diagram": "Reproducir diagrama",
      "drawdb-copy-join": "Copiar JOIN",
      "drawdb-find-unindexed-keys": "Buscar claves sin índice",
      "actual-budget-check-balances": "Comprobar saldos",
      "actual-budget-find-repeats": "Buscar posibles duplicados",
      "stackedit-paste-table": "Pegar tabla",
      "stackedit-check-anchors": "Revisar anclas",
      "mermaid-rename-node": "Vista previa del cambio",
      "mermaid-number-edges": "Numerar aristas",
      "plannotator-check-overlaps": "Revisar solapamientos",
      "plannotator-check-anchors": "Revisar anclas",
      "open-webui-compare-answers": "Comparar respuestas",
      "open-webui-collect-code": "Recopilar código",
      "svgedit-select-matching-paint": "Seleccionar color coincidente",
      "svgedit-merge-shades": "Unificar tonos",
      "graphviz-trace-branch": "Rastrear rama",
      "graphviz-shortest-route": "Ruta más corta",
      "jsoncrack-create-patch": "Crear parche",
      "jsoncrack-find-outliers": "Buscar valores atípicos",
      "dbeaver-compare-results": "Comparar resultados",
      "figcraft-check-tap-zones": "Revisar zonas táctiles",
      "openpencil-preview-breakpoints": "Vista previa por ancho",
      "openslide-speaker-teleprompter": "Teleprónter",
      "hyperframes-zoom-clicks": "Acercar clics",
      "pdfcraft-interleave-scans": "Intercalar escaneos",
      "pdfcraft-split-spreads": "Dividir pliegos",
      "jspaint-mirror-brush": "Pincel espejo",
      "jspaint-tile-preview": "Vista en mosaico",
      "deckcraft-estimate-pacing": "Estimar duración",
      "vscode-code-move": "Ver el código en movimiento",
      "vscode-canvas": "Lienzo",
      "deckcraft-flag-overflow": "Marcar desbordes",
      "wordcraft-find-repeats": "Buscar repeticiones",
      "wordcraft-check-acronyms": "Revisar siglas",
      "vscode-live-component": "Componente en vivo",
      "vscode-agent-workbench": "Espacio de trabajo de agentes",
      "vscode-pr-map": "Mapa de pull requests",
      "vscode-peel-stack": "Desplegar la pila",
      "designcraft-size-cover": "Calcular cubierta",
      "designcraft-weigh-copies": "Pesar ejemplares",
      "cadcraft-total-paths": "Sumar trazados",
      "cadcraft-group-circles": "Agrupar círculos",
      "filmcraft-copy-chapters": "Copiar capítulos",
      "filmcraft-zoom-clicks": "Acercar clics",
      "zed-test-screenshot": "Captura bajo la prueba",
      "ghostty-tag-agent": "Menciona a tu agente",
      "soundcraft-select-alternates": "Seleccionar notas alternas",
      "soundcraft-strum-chords": "Rasguear acordes",
      "materialcraft-find-dead-ends": "Buscar ramas sin salida",
      "materialcraft-trace-impact": "Rastrear impacto",
      "effectcraft-find-gaps": "Buscar huecos",
      "effectcraft-find-busy-frames": "Buscar picos",
      "notecraft-show-backlinks": "Mostrar vínculos entrantes",
      "notecraft-find-broken-links": "Buscar enlaces rotos",
      "mailcraft-split-inbox": "Bandeja dividida",
      "mailcraft-check-audience": "Revisar destinatarios",
      "figcraft-explode-layers": "Separar capas",
      "vectorcraft-compare-gaps": "Comparar espacios",
      "vectorcraft-flag-fractional-edges": "Marcar bordes fraccionarios",
      "lightcraft-focus-peaking": "Enfoque con resaltado",
      "lightcraft-blink-compare": "Comparación parpadeante",
      "solidcraft-check-bed-fit": "Comprobar cama",
      "solidcraft-compare-blanks": "Comparar bloques",
      "texturecraft-check-seams": "Revisar costuras",
      "texturecraft-budget-maps": "Presupuesto de mapas",
      "photocraft-keep-the-warp": "Mantener la curvatura",
      "photocraft-turbo": "PhotoCraft Turbo",
      "photocraft-check-fringes": "Revisar halos",
      "photocraft-smooth-brush": "Pincel suave",
      "posthog-rotate-dashboards": "Alternar paneles",
      "opendesign-comments": "Comentarios de diseño",
      "opendesign-check-tap-targets": "Revisar áreas táctiles",
      "presenton-comments": "Comentarios de presentación",
      "presenton-flag-overflow": "Marcar desbordes",
      "pireel-import-captions": "Importar subtítulos",
      "pireel-correct-all": "Buscar y reemplazar",
      "musescore-find-parallels": "Buscar paralelas",
      "musescore-check-page-turns": "Revisar pasos de página",
      "kdenlive-cut-pauses": "Cortar las pausas",
      "kdenlive-vertical-copy": "Crear una copia vertical",
      "audacity-detect-plosives": "Detectar plosivas",
      "audacity-tame-sibilance": "Domar la sibilancia",
      "figcraft-classic-tools": "Interfaz clásica",
      "figcraft-original-tabs": "Pestañas originales",
      "figcraft-agent-mentions": "Menciones de agentes",
      "figcraft-compare-gaps": "Comparar espaciados",
      "figcraft-export-presets": "Conjuntos de exportación",
      "figcraft-merge-shades": "Combinar tonos",
      "figcraft-simulate-colorblindness": "Simular daltonismo",
      "figcraft-stress-test-text": "Prueba de esfuerzo para texto",
      "figcraft-swatch-pinning": "Muestras fijadas",
      "openpencil-simulate-colorblindness": "Simular daltonismo",
      "openpencil-agent-mentions": "Menciones de agentes",
      "openpencil-merge-shades": "Combinar tonos",
      "openpencil-remap-fonts": "Reasignar fuentes",
      "openpencil-spacing-guides": "Comparar espaciados",
      "openpencil-stress-test-text": "Prueba de esfuerzo para texto",
      "openpencil-copy-all-text": "Copiar todo el texto",
      "openpencil-export-sets": "Conjuntos de exportación",
      "design-check-tap-zones": "Comprobar zonas de pulsación",
      "design-stress-text": "Sobrecargar texto",
      "photocraft-history-wipe": "Comparar versiones con un deslizador",
      "photocraft-darkroom": "Diseño de cuarto oscuro",
      "photocraft-agent-mentions": "Menciones de agentes",
      "photocraft-layer-names": "Buscar y reemplazar nombres de capas",
      "photocraft-separate-texture": "Separar textura",
      "compositor-compare-edits": "Comparar ediciones",
      "immich-library-shortcuts": "Atajos de biblioteca",
      "immich-selection-focus": "Enfocar selección",
      "immich-thumbnail-privacy": "Desenfocar miniaturas",
      "immich-compare-details": "Comparar detalles",
      "immich-rank-sharpness": "Clasificar nitidez",
      "excalidraw-tidy-diagram": "Organizar diagrama",
      "excalidraw-code-window": "Ventana de código",
      "excalidraw-slides": "Presentar marcos",
      "excalidraw-agent-mentions": "Menciones de agentes",
      "excalidraw-export-grid": "Exportar cuadrícula",
      "excalidraw-highlight-words": "Resaltar palabras",
      "excalidraw-insert-equation": "Insertar ecuación",
      "excalidraw-paste-table": "Pegar tabla",
      "excalidraw-select-branch": "Seleccionar rama",
      "comfyui-compare-workflows": "Comparar flujos de trabajo",
      "comfyui-trace-inputs": "Rastrear entradas",
      "squoosh-batch-compression": "Comprimir varias imágenes",
      "squoosh-choose-background": "Elegir fondo",
      "squoosh-crop-freely": "Recortar libremente",
      "squoosh-limit-size": "Limitar tamaño",
      "squoosh-presets": "Recetas de compresión",
      "simple-sidebar": "Barra lateral simple",
      "browser-element-picker": "Selector de elementos del navegador",
      inbox: "Bandeja de entrada",
      "last-project": "Nuevo chat en el último proyecto",
      "code-server-ask-selection": "Preguntar sobre el código seleccionado",
      "code-server-modern-workbench": "Banco de trabajo moderno",
      "code-server-vertical-tabs": "Pestañas verticales",
      "code-server-route-comments": "Enrutar comentarios",
      "zed-agent-tasks": "Preguntar desde Zed",
      "zed-compare-syntax": "Comparar sintaxis",
      "zed-open-workspace": "Abrir espacio de trabajo",
      "rscode-pr-map": "Mapa de Pull Request",
      "rscode-peel-stack": "Desplegar la pila",
      "zed-cursor-mode": "Modo Cursor",
      "ghostty-assistant-handoff":
        "Historial del asistente y traspaso de pantalla",
      "ghostty-fix-this-error": "Corregir errores",
      "ghostty-natural-language-terminal": "Sugerir comandos",
      "ghostty-toggle-tabs": "Alternar pestañas",
      "opencode-diff-bookmarks": "Marcadores de diferencias",
      "opencode-review": "Revisar progreso",
      "openclaw-prompt-preflight": "Comprobar antes de enviar",
      "openclaw-session-brief-export": "Copiar un traspaso",
      "opendaw-select-alternates": "Seleccionar notas alternas",
      "opendaw-strip-silence": "Eliminar silencios",
      "helio-arpeggio-patterns": "Patrones de arpegio",
      "helio-custom-scale": "Escala personalizada",
      "hyperframes-copy-chapters": "Copiar capítulos",
      "hyperframes-linked-narration": "Reemplazar narración",
      "appflowy-agent-mentions": "Mencionar agentes",
      "appflowy-assistant":
        "Preguntar al asistente sobre el texto seleccionado",
      "appflowy-export-markdown": "Exportar Markdown",
      "memos-carry-unfinished": "Traspasar pendientes",
      "memos-split-headings": "Dividir encabezados",
      "gridcraft-compare-sheets": "Comparar hojas",
      "gridcraft-unpivot-columns": "Anular dinamización de columnas",
      "univer-match-names": "Emparejar nombres",
      "univer-agent-mentions": "Menciones de agentes",
      "univer-compare-sheets": "Comparar hojas",
      "univer-formula-auditor": "Auditar fórmulas",
      "univer-split-rows": "Dividir filas",
      "univer-unpivot-columns": "Anular dinamización de columnas",
      "univer-highlight-duplicates": "Resaltar duplicados",
      "univer-quick-pivot": "Tabla dinámica rápida",
      "univer-keep-latest": "Conservar el más reciente",
      "openslide-agent-mentions": "Menciones de agentes",
      "openslide-loop-slides":
        "Elige en qué diapositiva empieza el bucle y cuánto tiempo se muestra cada una.",
      "openslide-print-handouts": "Imprimir folletos",
      "openslide-skip-slides": "Omitir diapositivas",
      "openslide-speaker-notes": "Ensayar tiempos de diapositivas",
      "pdfcraft-agent-mentions": "Menciones de agentes",
      "pdfcraft-compare-ocr": "Comparar texto escaneado",
      "pdfcraft-find-blanks": "Buscar páginas en blanco",
      "pdfcraft-find-duplicates": "Buscar páginas duplicadas",
      "dbeaver-assistant": "Preguntar al asistente sobre SQL",
      "dbeaver-copy-mermaid": "Copiar Mermaid",
      "dbeaver-query-studio": "Estudio de consultas",
      "posthog-pin-baseline": "Fijar línea base",
      "zen-agent-split-view": "Vista dividida del agente",
      "zen-ask-my-tabs": "Preguntar entre pestañas",
      "zen-link-scrolling": "Vincular desplazamiento",
      "zen-smart-history": "Buscar una visita anterior",
      "zen-snooze-tabs": "Posponer pestañas",
      "zen-tab-cleanup": "Archivar pestañas inactivas",
      "zen-website-redesign": "Estilos de lectura del sitio",
      "brave-ask-my-tabs": "Comparar pestañas seleccionadas",
      "drawio-loose-connectors": "Revisar conectores sueltos",
      "drawio-compare-revisions": "Comparar versiones",
      "rustyfiles-compare-folders": "Comparar carpetas",
      "syncthing-sync-help": "Copiar un informe de sincronización",
      "syncthing-test-ignores": "Probar exclusiones",
      "mail-priority-inbox": "Bandeja de entrada prioritaria",
      "mail-split-pane": "Panel de lectura dividido",
      "mail-compose-dock": "Redacción acoplada",
      "mail-unanswered-questions": "Preguntas sin responder",
      "clips-copy-chapters": "Copiar capítulos",
      "clips-loop-selection": "Selección en bucle",
      "calendar-conflict-preview": "Vista previa de conflictos",
      "calendar-focus-blocks": "Bloques de concentración",
      "calendar-meeting-briefs": "Resúmenes previos a reuniones",
      "super-productivity-freshstart": "Reprogramar tareas vencidas",
      "super-productivity-focus3": "Tres de hoy",
      "super-productivity-quick-capture": "Captura rápida",
      "lapce-review-changes": "Revisar cambios",
      "codeedit-review-changes": "Revisar cambios",
      "mailspring-split-inbox": "Bandeja de entrada dividida",
      "chrome-devtools-quick-ports": "Accesos rápidos de servidor local",
      "chrome-devtools-responsive-bar": "Barra de vista adaptable",
      "mailspring-check-recipients": "Comprobar destinatarios",
      "mailspring-palette": "Comandos de correo",
      "mailspring-smart-followups": "Recordatorios de seguimiento",
      "storybook-story-jump": "Salto rápido entre historias",
      "storybook-viewport-bar": "Barra de vista adaptable",
    },
    modSummaries: {
      "lightcraft-darkroom":
        "Elige Darkroom en Ver → Apariencia para usar paneles flotantes y una barra estrecha.",
      "figcraft-pdf-page-order":
        "En Archivo, ordena los marcos del PDF sin moverlos en el lienzo.",
      "thread-notifications":
        "Haz clic derecho en un hilo para activar avisos, sonido o silencio solo en ese chat.",
      "thread-compaction":
        "Elige cuánto historial conserva cada hilo de T3 Code. Inicia cada ciclo con una nota breve.",
      captains:
        "Ten tus agentes y sus hilos arriba en la barra lateral. Por @be_arsh.",
      foyer: "Consulta lo que necesita tu atención",
      "foyer-fleet": "Organiza tus chats en un lienzo",
      "foyer-activity": "Sigue los archivos que lee y modifica el agente",
      "j3-code":
        "Chats compactos en una línea por defecto, espacio con estilo de vidrio, habilidades primero en el menú / y archivo de chats cerrados con confirmación. Incluye Panel de espacio de trabajo y Selector de imágenes.",
      "workspace-panel":
        "Panel lateral derecho compacto inspirado en J3 que agrupa detalles del espacio de trabajo y uso con secciones plegables, abierto desde el control nativo de detalles del hilo.",
      "image-switcher":
        "Abre un grupo de imágenes en T3 Code en escritorio y salta directamente entre ellas con botones con nombre bajo la vista previa, manteniendo las teclas de flecha.",
      "excalidraw-run-diagram":
        "Pulsa el botón de reproducción y sigue un pulso por las flechas del diagrama.",
      "mailspring-check-recipients":
        "Para quienes ya tienen Mailspring instalado. Detecta si vas a responder a todo el grupo y cambia al remitente antes de enviar.",
      "mailspring-palette":
        "Para quienes ya tienen Mailspring instalado. Escribe una acción y aplícala al mensaje seleccionado.",
      "mailspring-smart-followups":
        "Para quienes ya tienen Mailspring instalado. Identifica conversaciones sin respuesta. Con un clic, pospón el aviso o redacta un mensaje de seguimiento.",
      "mailspring-split-inbox":
        "Para quienes ya tienen Mailspring instalado. Céntrate en las conversaciones personales y deja los boletines en una vista aparte para leerlos más tarde.",
      "drawdb-copy-join": "Copia el JOIN SQL más corto entre dos tablas.",
      "drawdb-find-unindexed-keys":
        "Encuentra claves externas sin un índice que coincida.",
      "actual-budget-check-balances":
        "Compara los saldos de las cuentas con los movimientos en una exportación JSON completa de YNAB antes de importarla.",
      "actual-budget-find-repeats":
        "Detecta posibles pagos e ingresos repetidos por cuenta, beneficiario, fecha e importe.",
      "stackedit-paste-table":
        "Pega un rango de celdas en el editor para crear una tabla Markdown.",
      "stackedit-check-anchors":
        "Haz clic derecho en un enlace a un encabezado de la vista previa para encontrar enlaces rotos y saltar a su código Markdown.",
      "mermaid-rename-node":
        "Revisa todas las líneas afectadas antes de cambiar el ID de un nodo.",
      "mermaid-number-edges":
        "Haz clic en el número junto a una flecha de un diagrama de flujo para ir a su línea de código.",
      "plannotator-check-overlaps":
        "Salta entre ediciones que afectan a las mismas palabras antes de enviar tus comentarios.",
      "plannotator-check-anchors":
        "Salta desde un enlace roto hasta su lugar en el Markdown.",
      "open-webui-compare-answers":
        "Mira qué palabras o líneas cambiaron entre dos respuestas a la misma pregunta.",
      "open-webui-collect-code":
        "Descarga en orden todos los bloques de código de una respuesta en un archivo Markdown.",
      "svgedit-select-matching-paint":
        "Selecciona formas visibles y desbloqueadas con el mismo color de relleno o de contorno.",
      "svgedit-merge-shades":
        "Revisa los colores de relleno similares, elige qué tonos combinar y deshaz todos los cambios de una vez.",
      "graphviz-trace-branch":
        "Descubre qué nodos son inaccesibles desde el nodo elegido sin modificar el código DOT.",
      "graphviz-shortest-route":
        "Consulta la ruta con menos aristas entre dos nodos.",
      "jsoncrack-create-patch":
        "Compara dos versiones de tu JSON y copia o descarga los cambios como un parche.",
      "jsoncrack-find-outliers":
        "Haz clic derecho en un arreglo para saltar a objetos con claves faltantes o tipos de valor inconsistentes. Pulsa Escape para limpiar.",
      "dbeaver-compare-results":
        "Empareja dos resultados SQL por una columna única para encontrar celdas añadidas, eliminadas y modificadas.",
      "figcraft-check-tap-zones":
        "Encuentra zonas táctiles pequeñas y mira cuáles se solaparían al ampliarlas.",
      "openpencil-preview-breakpoints":
        "Compara un marco con diseño automático en anchos de móvil, tableta y escritorio, lado a lado.",
      "openslide-speaker-teleprompter":
        "Lee las notas del orador con desplazamiento automático sin perder de vista la siguiente diapositiva ni el tiempo transcurrido.",
      "hyperframes-zoom-clicks":
        "Amplía los controles pulsados con el registro de clics de una grabación.",
      "pdfcraft-interleave-scans":
        "Combina una pila de anversos y una pila invertida de reversos en un único PDF en orden correcto.",
      "pdfcraft-split-spreads":
        "Convierte un escaneo con dos páginas de libro por imagen en páginas individuales legibles en orden.",
      "jspaint-mirror-brush":
        "Pinta formas simétricas de un solo trazo con espejo horizontal o vertical del pincel.",
      "jspaint-tile-preview":
        "Previsualiza patrones continuos en una cuadrícula 3x3 en vivo mientras pintas el mosaico central.",
      "deckcraft-estimate-pacing":
        "Encuentra diapositivas cuyas notas tardan más en leerse en voz alta que el tiempo que tienen asignado.",
      "vscode-code-move":
        "Mira cómo el código movido viaja a su nuevo archivo y luego lee lo que queda.",
      "vscode-canvas":
        "Edita los archivos abiertos en tarjetas conectadas por sus importaciones.",
      "deckcraft-flag-overflow":
        "Ve a los cuadros de texto que siguen desbordándose después del ajuste automático.",
      "wordcraft-find-repeats":
        "Salta entre las copias de un mismo párrafo del documento.",
      "wordcraft-check-acronyms":
        "Encuentra siglas que usas antes de explicar su significado.",
      "vscode-live-component":
        "Arrastra un número en el código de React y observa cómo cambia el componente justo debajo.",
      "vscode-agent-workbench":
        "Ten el chat junto al código y cambia a la ventana independiente Agents con un diseño oscuro y compacto.",
      "vscode-pr-map":
        "Mira cada archivo de una pull request como un recuadro y amplía su diff.",
      "vscode-peel-stack":
        "Lee una pila de pull requests como un solo diff y luego saca una cualquiera.",
      "designcraft-size-cover":
        "Calcula el lomo, los pliegues y el tamaño total de la cubierta para un libro encuadernado con cola.",
      "designcraft-weigh-copies":
        "Estima el peso del papel de un ejemplar o de toda la tirada.",
      "cadcraft-total-paths":
        "Suma las longitudes de líneas, arcos, círculos y polilíneas ligeras por capa para presupuestar el corte. Los bloques se omiten.",
      "cadcraft-group-circles":
        "Compara los círculos sueltos por diámetro y copia las coordenadas de sus centros por capa.",
      "filmcraft-copy-chapters":
        "Copia las marcas de tiempo de capítulos desde tus marcadores para un vídeo de YouTube.",
      "filmcraft-zoom-clicks":
        "Convierte los clics grabados en fotogramas clave de zoom editables en un clip de vídeo.",
      "zed-test-screenshot":
        "Mira la captura que falló justo debajo de la prueba de Playwright y arrastra para compararla.",
      "ghostty-tag-agent":
        "Pregunta a @claude o @codex por un error del terminal y pide cambios en el comando sugerido.",
      "soundcraft-select-alternates":
        "Selecciona las notas alternas de cada tono MIDI para ajustar su velocidad.",
      "soundcraft-strum-chords":
        "Escalona las notas de los acordes MIDI de graves a agudas o al revés en un solo paso.",
      "materialcraft-find-dead-ends":
        "Ve a las ramas que no llegan a ninguna salida del material.",
      "materialcraft-trace-impact":
        "Consulta la ruta más corta desde el nodo seleccionado hasta cada salida afectada.",
      "effectcraft-find-gaps":
        "Encuentra huecos en el área de trabajo donde no hay ninguna capa visual activa.",
      "effectcraft-find-busy-frames":
        "Salta a las partes del área de trabajo donde se superponen más capas visuales.",
      "notecraft-show-backlinks":
        "Salta a los párrafos de otras páginas que enlazan con la página actual.",
      "notecraft-find-broken-links":
        "Encuentra enlaces a páginas que faltan en la parte del cuaderno en la que buscas.",
      "mailcraft-split-inbox":
        "Prueba las pestañas Direct y Lists en la bandeja de entrada de ejemplo de MailCraft. En un Mac, sal de MailCraft antes de añadir este mod; reconstruye la aplicación. Puedes importar archivos .eml y .mbox guardados en la edición para navegador, pero aquí no puedes conectar una bandeja de entrada activa.",
      "mailcraft-check-audience":
        "Resalta los destinatarios añadidos desde la respuesta anterior junto con las comprobaciones de direcciones externas y similares en Responder a todos.",
      "figcraft-explode-layers":
        "Inclina un marco en 3D y separa sus capas para ver qué hay debajo.",
      "vectorcraft-compare-gaps":
        "Marca el único espacio irregular en una fila de formas seleccionadas directamente en el lienzo.",
      "vectorcraft-flag-fractional-edges":
        "Encuentra formas cuyos bordes caen entre píxeles al tamaño de exportación elegido.",
      "lightcraft-focus-peaking":
        "Resalta los bordes nítidos para comprobar el enfoque.",
      "lightcraft-blink-compare":
        "Alterna entre dos tomas con exactamente el mismo desplazamiento y zoom para que destaquen los pequeños cambios de enfoque y exposición.",
      "solidcraft-check-bed-fit":
        "Comprueba si una pieza cabe en tu impresora 3D en seis orientaciones distintas.",
      "solidcraft-compare-blanks":
        "Compara cuánto material quitarías de un bloque rectangular o de una barra redonda.",
      "texturecraft-check-seams":
        "Encuentra bordes que no encajan y podrían dejar costuras visibles al repetir una textura.",
      "texturecraft-budget-maps":
        "Compara la memoria gráfica estimada que usan tus texturas a resolución completa y a la mitad.",
      "photocraft-keep-the-warp":
        "Mantén una deformación de 4 × 2, 2 × 4 o 4 × 4 al usar Replace Contents en un objeto inteligente.",
      "photocraft-turbo":
        "Acelera la apertura de PSD con capas, la composición de capas, la exportación PNG y el cambio de tamaño bicúbico.",
      "photocraft-check-fringes":
        "Encuentra halos claros u oscuros alrededor de un recorte y salta a cada uno en Select and Mask.",
      "photocraft-smooth-brush":
        "Haz los trazos rápidos más redondeados y menos dentados.",
      "posthog-rotate-dashboards":
        "Elige qué paneles rotan en una pantalla compartida y cada cuánto cambian.",
      "opendesign-comments":
        "Menciona a @Claude en un comentario para recibir opiniones sin salir de tu diseño.",
      "opendesign-check-tap-targets":
        "Encuentra botones y enlaces pequeños al tamaño actual de la vista previa.",
      "presenton-comments": "Pide a @Claude que mejore una diapositiva.",
      "presenton-flag-overflow": "Ve a las diapositivas con texto recortado.",
      "pireel-import-captions":
        "Haz clic en Import SRT y elige tu archivo .srt para añadir subtítulos editables a la línea de tiempo.",
      "pireel-correct-all":
        "Reemplaza el texto repetido dentro de cada subtítulo sin alterar los tiempos.",
      "musescore-find-parallels":
        "Encuentra quintas y octavas paralelas donde dos partes tocan notas sueltas que empiezan a la vez.",
      "musescore-check-page-turns":
        "Encuentra los cambios de página en los que el músico no tiene tiempo suficiente para pasarla.",
      "kdenlive-cut-pauses":
        "Crea una copia más ágil de tu línea de tiempo sin los huecos de silencio.",
      "kdenlive-vertical-copy":
        "Convierte un proyecto horizontal en una copia 9:16 que aún puedes ajustar clip a clip.",
      "audacity-detect-plosives":
        "Marca los pops y golpes de una grabación de voz para que puedas corregir cada uno.",
      "audacity-tame-sibilance":
        "Suaviza los sonidos S y SH ásperos en una grabación de voz.",

      "excalidraw-code-window":
        "Resalta la sintaxis de fragmentos de código en un dibujo de Excalidraw.",
      "super-productivity-focus3":
        "Marca tres tareas con una estrella en Today para plegar el resto y mantener visibles las urgentes.",
      "squoosh-batch-compression":
        "Compara los tamaños de los archivos y guarda los JPEG por separado o juntos en un archivo ZIP.",
      "opencode-review":
        "Marca un archivo como revisado y salta a la siguiente diferencia.",
      "figcraft-classic-tools":
        "Fija las herramientas arriba, con las capas a la izquierda y el diseño a la derecha.",
      "photocraft-history-wipe":
        "Arrastra el separador para comparar el lienzo con una versión fijada en el historial.",
      "photocraft-clean-cutout":
        "Usa la detección de sujetos de Apple en Agent-Native Desktop con macOS 14 o posterior. La versión independiente de PhotoCraft usa su propio recorte.",
      "pdfcraft-compare-ocr":
        "Compara el texto de un PDF escaneado con una nueva pasada de OCR y aplica solo las correcciones que elijas.",
      "hyperframes-linked-narration":
        "Escucha una nueva toma y sustituye el subtítulo y el audio a la vez.",
      "appflowy-export-markdown":
        "Exporta páginas o espacios a Markdown con encabezados, listas de tareas, tablas sencillas y código.",
      "excalidraw-paste-table":
        "Pega celdas copiadas de una hoja de cálculo y conviértelas de una vez en una tabla editable en la pizarra.",
      "univer-compare-sheets":
        "Consulta exactamente qué valores han cambiado entre dos versiones de una hoja.",
      "univer-formula-auditor":
        "Recorre una fórmula paso a paso y resalta sus entradas y las celdas que usan directamente su resultado.",
      "univer-match-names":
        "Empareja «Acme, Inc.» con «ACME Incorporated» en dos listas y deja las coincidencias ambiguas para que las revises.",
      "univer-split-rows":
        "Convierte una lista de invitados separada por comas en una fila por persona y copia los detalles del evento a cada fila.",
      "univer-unpivot-columns":
        "Convierte columnas mensuales en filas de fechas y ventas, y conserva el nombre de cada cliente.",
      "excalidraw-tidy-diagram":
        "Convierte un diagrama de flujo enredado en filas fáciles de leer sin desconectar sus flechas.",
      "excalidraw-slides":
        "Usa las flechas para moverte entre marcos y Esc para volver a tu lienzo.",
      "appflowy-assistant":
        "Pregunta sobre el texto seleccionado en una página.",
      "excalidraw-agent-mentions":
        "Menciona a @Claude o @ChatGPT en un comentario del diagrama para preguntar qué pasos faltan.",
      "excalidraw-export-grid":
        "Conserva la cuadrícula detrás de tu dibujo al exportarlo como PNG o SVG.",
      "excalidraw-highlight-words":
        "Marca solo la fecha límite en amarillo sin dividir un párrafo en cuadros separados.",
      "excalidraw-insert-equation":
        "Escribe una fracción en LaTeX y obtén una ecuación nítida que puedes volver a abrir y editar en la pizarra.",
      "drawio-loose-connectors":
        "Encuentra desde la barra de menús extremos sueltos cerca de formas en un diagrama guardado.",
      "drawio-compare-revisions":
        "Revisa desde la barra de menús los cambios de etiquetas y conexiones entre dos diagramas guardados.",
      "rustyfiles-compare-folders":
        "Encuentra los archivos que faltan o han cambiado en dos carpetas desde la barra de menús.",
      "univer-agent-mentions":
        "Etiqueta a @Claude o @ChatGPT en un comentario de celda y responde en el mismo hilo.",
      "appflowy-agent-mentions":
        "Pregunta en un comentario a @Claude o @ChatGPT sobre una nota o el texto seleccionado.",
      "excalidraw-select-branch":
        "Arrastra en bloque una rama del diagrama de flujo sin mover las formas compartidas con otras ramas.",
      "gridcraft-compare-sheets":
        "Resalta los valores modificados, añadidos y eliminados entre dos hojas.",
      "gridcraft-unpivot-columns":
        "Convierte las columnas mensuales en filas en una hoja nueva y mantén la original intacta.",
      "hyperframes-copy-chapters":
        "Copia los títulos y las marcas de tiempo de los capítulos para la descripción de tu vídeo.",
      "memos-carry-unfinished":
        "Inicia un borrador vinculado solo con las tareas sin marcar de una nota.",
      "memos-split-headings":
        "Revisa cada encabezado Markdown y crea una nota vinculada por encabezado.",
      "univer-highlight-duplicates":
        "Detecta valores o filas repetidos y copia datos limpios a una hoja nueva.",
      "univer-quick-pivot":
        "Elige cómo agrupar las ventas por región y mes, y pon los totales en una hoja nueva.",
      "posthog-pin-baseline":
        "Fija los valores de las tarjetas numéricas cargadas y mira qué cambia al actualizar el panel.",
      "univer-keep-latest":
        "Conserva la fila más reciente de cada ID y guarda las anteriores como referencia.",
      "design-check-tap-zones":
        "Resalta los objetivos táctiles pequeños o superpuestos.",
      "design-stress-text":
        "Alarga las etiquetas un 35 % sin cambiar el diseño.",
      "figcraft-simulate-colorblindness":
        "Mira cómo se ve tu diseño con cuatro tipos de daltonismo sin cambiar sus colores.",
      "openpencil-merge-shades":
        "Iguala rellenos y trazos similares en un conjunto de iconos usando el tono más común de cada grupo.",
      "openpencil-simulate-colorblindness":
        "Comprueba cómo podrían ver tu diseño personas que perciben los colores de forma distinta.",
      "openslide-print-handouts":
        "Coloca tres diapositivas junto a un espacio con líneas para notas en cada página del PDF.",
      "pdfcraft-find-duplicates":
        "Detecta páginas repetidas en un PDF combinado y decide cuáles conservar.",
      "photocraft-layer-names":
        "Sustituye una palabra en los nombres seleccionados sin cambiar la imagen.",
      "openpencil-copy-all-text":
        "Copia el texto de un marco o varias capas para traducirlo.",
      "pdfcraft-find-blanks":
        "Revisa las páginas que parecen estar en blanco en un escaneo a doble cara y elimina solo las que selecciones.",
      "figcraft-original-tabs":
        "Abre cada archivo de diseño en su propia pestaña.",
      "figcraft-agent-mentions":
        "Etiqueta a Claude o Codex en un comentario de diseño.",
      "chrome-devtools-responsive-bar":
        "Encuentra los elementos que hacen que una página local se salga del borde de la ventana gráfica.",
      "figcraft-compare-gaps":
        "Detecta el único espacio irregular en una fila de tarjetas.",
      "figcraft-export-presets":
        "Añade a la vez exportaciones PNG de 1x, 2x y 3x a una capa o un marco.",
      "figcraft-merge-shades":
        "Unifica los colores de relleno similares de la selección y conserva las diferencias intencionadas.",
      "figcraft-stress-test-text":
        "Alarga las etiquetas un 35 % para ver qué botones se descuadran al traducir el diseño.",
      "figcraft-swatch-pinning":
        "Fija tus muestras de color favoritas en el selector de color y reutilízalas en distintos archivos.",
      "openpencil-agent-mentions":
        "Etiqueta a @Claude o @ChatGPT en un comentario de diseño para que edite el texto o la maquetación.",
      "openpencil-remap-fonts":
        "Cambia de tipografía y elige sustitutos para los grosores que faltan.",
      "openpencil-spacing-guides":
        "Mide el espacio entre formas en píxeles antes de mover nada.",
      "openpencil-stress-test-text":
        "Previsualiza etiquetas más largas y con acentos en una copia de tu marco para detectar texto cortado antes de traducir.",
      "openslide-agent-mentions":
        "Etiqueta a @Claude o @ChatGPT en un comentario de diapositiva para pedir sugerencias sobre el texto o la región seleccionados.",
      "openslide-loop-slides":
        "Elige en qué diapositiva empieza el bucle y cuánto tiempo se muestra cada una.",
      "openslide-skip-slides":
        "Presenta la versión corta de una charla sin borrar las diapositivas técnicas de tu presentación.",
      "openslide-speaker-notes":
        "Fija un límite de tiempo para cada diapositiva y mira cuáles se alargan al ensayar.",
      "pdfcraft-agent-mentions":
        "Pregunta en un comentario del PDF a @Claude o @ChatGPT sobre una cláusula.",
      "storybook-story-jump":
        "Elige cualquier historia en la barra superior para abrirla en tu Storybook local.",
      "storybook-viewport-bar":
        "Comprueba si una historia cabe en móvil, tableta y pantalla a todo el ancho.",
      "comfyui-compare-workflows":
        "Abre Workflow para comparar semillas, pasos, samplers y conexiones con otro archivo JSON.",
      "comfyui-trace-inputs":
        "Haz clic derecho en un nodo para seleccionar todo lo que lo alimenta. Pulsa Esc para quitar la selección.",
      "openpencil-export-sets":
        "Exporta cada capa seleccionada como SVG y en tres tamaños PNG en un solo ZIP.",
      "clips-copy-chapters":
        "Previsualiza y copia los capítulos editados como marcas de tiempo de YouTube.",
      "clips-loop-selection":
        "Reproduce una y otra vez un pasaje seleccionado de la transcripción hasta que pulses Escape.",
      "opendaw-strip-silence":
        "Elimina los silencios entre tomas de voz y mantén cada frase a tempo.",
      "photocraft-separate-texture":
        "Divide una capa de foto en textura y tono para retocar cada una por separado.",
      "super-productivity-freshstart":
        "Reprograma juntas las tareas atrasadas sin mover sus fechas límite.",
      "photocraft-darkroom":
        "Da más espacio a tu foto con un espacio de trabajo oscuro y paneles flotantes.",
      "photocraft-agent-mentions":
        "Pregunta a @Claude o @Codex sobre una capa y recibe la respuesta en su hilo de comentarios.",
      "brave-ask-my-tabs":
        "Reúne en una sola pregunta las pestañas que elijas y revisa las fuentes y la redacción antes de compartirla.",
      "compositor-compare-edits":
        "Compara desde la barra de menús dos proyectos o imágenes guardados arrastrando un separador.",
      "helio-arpeggio-patterns":
        "Prueba cinco patrones de arpegio en los acordes seleccionados.",
      "helio-custom-scale":
        "Añade una escala de blues que puedes editar. Úsala si aún no has añadido escalas personalizadas.",
      "opendaw-select-alternates":
        "Selecciona una de cada dos, tres o cuatro notas para editarlas juntas.",
      "squoosh-choose-background":
        "Coloca un logotipo transparente sobre el color exacto de la marca antes de exportar un JPEG.",
      "squoosh-crop-freely":
        "Dibuja un recorte alrededor de la parte que quieres conservar y compara ambos codificadores con esa misma imagen.",
      "squoosh-limit-size":
        "Ajusta automáticamente la calidad de JPEG, WebP o AVIF para no superar un tamaño de archivo.",
      "squoosh-presets":
        "Elige una receta para imágenes web, avatares o publicaciones en redes sociales y ajusta después la calidad.",
      "zen-agent-split-view":
        "Abre Agent-Native junto a la página actual en la barra lateral de Zen.",
      "zen-ask-my-tabs":
        "Elige las pestañas sobre las que quieres preguntar y revisa lo que compartirás con tu asistente.",
      "zen-link-scrolling":
        "Desplázate a la vez por dos versiones de un documento en la vista dividida.",
      "zen-snooze-tabs":
        "Aparta una pestaña de investigación hasta mañana por la mañana y haz que se vuelva a abrir en su espacio de trabajo.",
      "zen-tab-cleanup":
        "Cierra pestañas duplicadas e inactivas de una vez y restáuralas más tarde.",
      "zen-website-redesign":
        "Guarda el tamaño de letra y el contraste para un sitio concreto.",
      "immich-selection-focus":
        "Atenúa las miniaturas no seleccionadas mientras eliges fotos.",
      "immich-thumbnail-privacy":
        "Muestra cada foto al pasar el cursor por encima o al enfocarla con el teclado.",
      "syncthing-sync-help":
        "Revisa un informe que omite nombres de carpetas, rutas e ID de dispositivos.",
      "super-productivity-quick-capture":
        "Escribe una tarea, una fecha, #project y una duración en una línea. Pulsa Enter para guardar.",
      "syncthing-test-ignores":
        "Pega rutas relativas en Ignore Patterns para ver la primera regla coincidente antes de guardar.",
      "immich-compare-details":
        "Amplía y desplaza dos fotos a la vez para comparar el mismo punto lado a lado.",
      "immich-rank-sharpness":
        "Mira cuál de varias fotos casi idénticas tiene el detalle más nítido antes de decidir qué conservas.",
      "dbeaver-copy-mermaid":
        "Pega directamente en un README un diagrama editable de las relaciones de la base de datos.",
      "ghostty-toggle-tabs":
        "Pulsa Command+B para volver a la pestaña anterior de Ghostty y otra vez para regresar.",
      "zed-compare-syntax":
        "Encuentra la única expresión que ha cambiado en un archivo lleno de cambios de formato.",
      "zed-open-workspace":
        "Abre un archivo de espacio de trabajo de VS Code y mira cómo todas las carpetas locales de proyectos aparecen juntas en Zed.",
      "rscode-pr-map":
        "Muestra cada archivo cambiado como un mosaico agrupado por carpeta y abre su diff al instante.",
      "rscode-peel-stack":
        "Lee una pila de commits o ramas como un solo diff y separa cada capa por sí sola.",
      "code-server-vertical-tabs":
        "Busca archivos abiertos por grupo de editor en una barra lateral vertical.",
      "mail-priority-inbox": "Muestra primero las conversaciones importantes.",
      "calendar-conflict-preview":
        "Mira qué eventos se solapan y prueba hasta dos horarios alternativos antes de guardar.",
      "mail-split-pane":
        "Mantén la bandeja de entrada a la izquierda y lee la conversación seleccionada a la derecha.",
      inbox:
        "Mira qué chats esperan una respuesta, la revisión de un plan o una aprobación.",
      "calendar-focus-blocks":
        "Elige cuánto tiempo necesitas para concentrarte y encuentra huecos libres en tu calendario.",
      "mail-compose-dock":
        "Escribe un borrador mientras revisas tu bandeja de entrada.",
      "mail-unanswered-questions":
        "Detecta las preguntas que tu borrador aún no ha respondido.",
      "calendar-meeting-briefs":
        "Prepara un resumen privado a partir de un evento.",
      "dbeaver-assistant": "Pregunta sobre el SQL seleccionado sin ejecutarlo.",
      "last-project":
        "Pulsa ⌘N para iniciar un chat en tu proyecto actual o en el último. Si no hay ningún proyecto disponible, elige uno.",
      "codeedit-review-changes":
        "Recorre los cambios de código desde la barra de menús y marca lo que ya has revisado.",
      "ghostty-assistant-handoff":
        "Pulsa Cmd+Shift+A para copiar la ruta de un archivo con el historial del terminal o Cmd+Option+A para incluir solo la pantalla actual.",
      "ghostty-fix-this-error":
        "Selecciona un error y pulsa ⇧⌘I para preguntar a Agent-Native cómo solucionarlo.",
      "ghostty-natural-language-terminal":
        "Pulsa ⌘I para describir lo que quieres y pedir a Agent-Native un comando de shell.",
      "lapce-review-changes":
        "Recorre los cambios de código desde la barra de menús y marca lo que ya has revisado.",
      "openclaw-prompt-preflight":
        "Revisa los avisos sobre comandos arriesgados en tu prompt antes de enviarlo.",
      "openclaw-session-brief-export":
        "Copia fragmentos de tu primera petición y de los últimos mensajes en una nota de traspaso editable.",
      "opencode-diff-bookmarks":
        "Fija fragmentos de diff para volver a ellos y lleva la cuenta de los archivos revisados en todo tu espacio de trabajo.",
      "zed-agent-tasks":
        "Guarda el código seleccionado con su nombre de archivo y número de línea para poder preguntar por él a un asistente.",
      "code-server-ask-selection":
        "Copia el código seleccionado con su nombre de archivo para el chat.",
      "code-server-modern-workbench":
        "Mueve la barra de herramientas por encima de la barra lateral y pulsa Cmd+K para preguntar a un agente sobre el código seleccionado.",
      "dbeaver-query-studio":
        "Ve más SQL y resultados con una barra de herramientas más pequeña y filas compactas con franjas.",
      "zed-cursor-mode":
        "Usa los temas claro y oscuro de Cursor con atajos conocidos de VS Code y Cursor.",
      "code-server-route-comments":
        "Convierte una nota de revisión // @Claude o // @ChatGPT en una edición específica que puedes inspeccionar antes de aplicarla.",
      "immich-library-shortcuts":
        "Pulsa Alt + Shift + 1, 2 o 3 para abrir Fotos, Álbumes o Favoritos.",
      "zen-smart-history":
        "Busca en tu historial un sitio específico dentro de un rango de fechas, desde el teclado.",
      "chrome-devtools-quick-ports":
        "Rellena con un clic la dirección localhost para Vite, Next.js, Astro o Storybook sin escanear tus puertos.",
    },
    modImages: {
      figcraft: {
        before: "Barra de herramientas flotante bajo la capa seleccionada",
        after:
          "La misma capa seleccionada con la barra de herramientas fija arriba",
      },
      pdfcraft: {
        before: "Se conserva el número de factura original",
        after: "Se selecciona el total corregido para sustituirlo",
      },
      hyperframes: {
        before: "Nueva toma lista para comparar con el subtítulo original",
        after: "Subtítulo y grabación actualizados con la opción de deshacer",
      },
    },
    freeAlternative: "Alternativa gratuita y de código abierto a {{product}}",
    installCount_one: "{{formatted}} instalación",
    installCount_many: "{{formatted}} instalaciones",
    installCount_other: "{{formatted}} instalaciones",
    modInstallOptions: "Usar el terminal o tu agente",
    skillInstall: "Instalar con la habilidad",
    installSkill: "Instala primero la habilidad",
    terminalInstall: "Instalar desde el terminal",
    excalidrawIntro:
      "Dibuja un diagrama de flujo en una pizarra compartida. Añade Tidy diagram para alinear las formas conectadas o pega celdas de una hoja de cálculo como tabla editable.",
    otherAlternatives: "Otras alternativas a {{product}}",
    sourceChecked: "consultados en {{date}}",
    openpencilIntro:
      "Abre un archivo .fig y edita sus capas en tu equipo. Personaliza OpenPencil en Agent-Native con mods para reasignar fuentes o ver la distancia entre capas.",
    figcraftIntro:
      "Crea un prototipo interactivo a partir de tus pantallas. Personaliza FigCraft en Agent-Native con mods que señalan las zonas táctiles demasiado pequeñas o comprueban si caben etiquetas más largas.",
    photocraftIntro:
      "Edita fotos con capas y máscaras. Añade a PhotoCraft en Agent-Native un separador que puedes arrastrar para comparar tus cambios con una versión anterior.",
    modDetail: {
      about: "Sobre {{app}}",
      more: "Más mods para {{app}}",
      alternativeInfo:
        "{{app}} es una alternativa de código abierto a {{product}}. Descárgala gratis y personalízala con Agent-Native.",
      appInfo: "Descarga {{app}} gratis y personalízala con Agent-Native.",
      unavailable: "{{name}} no está disponible para instalar en este momento.",
      spedUp: "Grabación acelerada.",
      get: "Obtener este mod",
      forApp: "para {{app}}",
      selectMod: "En la ficha de {{app}}, elige «{{name}}» en Mods.",
      before: "Antes",
      after: "Después",
      figcraft:
        "Elige «Classic UI» en «View → Panels». Selecciona una capa a la izquierda y ajusta su relleno a la derecha. Vuelve a la interfaz anterior desde el mismo menú sin mover nada en el lienzo. Si la barra aparece compacta, ensancha el editor.",
      pdfcraft:
        "En OCR Verify, compara el texto incrustado con un nuevo escaneo. Conserva el número de factura, selecciona el total corregido y aplica los cambios.",
      hyperframes:
        "En «Narration», selecciona un subtítulo, edita la línea y elige una grabación. Escucha ambas tomas y comprueba que la nueva termine antes de la siguiente entrada. Aplica el cambio para actualizar el texto y el audio a la vez.",
      host: "Un mod para {{app}}",
    },
    community: {
      all: "Todo",
      official: "Oficial",
      community: "Comunidad",
      originLabel: "Origen",
      shelf: "Mods de la comunidad",
      appsShelf: "Aplicaciones de la comunidad",
      byCreator: "Por {{creator}}",
      revision: "Revisión {{revision}}",
      basicPassedDetail: "Comprobaciones básicas superadas",
      basicFailed: "Las comprobaciones básicas fallaron",
      basicPending: "Comprobaciones básicas pendientes",
      basicNotRun: "Comprobaciones básicas no ejecutadas",
      aiPassed:
        "La IA no encontró problemas de seguridad evidentes en el código.",
      aiFailed: "El escaneo con IA de Agent-Native encontró problemas",
      aiPending: "Escaneo con IA de Agent-Native pendiente",
      securityChecks: "Controles de seguridad",
      loadingChanges: "Cargando cambios…",
      changesError: "No se pudieron cargar los cambios.",
      viewChanges: "Ver cambios en el código",
      howChecksBody:
        "Los controles pueden pasar por alto código malicioso. Un mod puede usar los mismos archivos, cuentas y herramientas que la aplicación. Eliminarlo no deshace las acciones que ya realizó.",
      t3Access:
        "Este mod puede acceder a tus chats, archivos y herramientas de agente en T3 Code.",
      accessTitle: "¿Qué puede hacer este código?",
      accessDescription:
        "El código de la comunidad puede cambiar cualquier parte de la aplicación. Podría leer tus archivos, ejecutar comandos o enviar datos a través de internet.",
      hostWarning:
        "Instala el código solo si confías en {{creator}}. No se ha revisado de forma independiente.",
      hostWarningAccess: "Este mod puede usar {{access}} en {{app}}.",
      loading: "Cargando mods de la comunidad…",
      appsLoading: "Cargando aplicaciones de la comunidad…",
      loadError:
        "Los mods de la comunidad no se están cargando ahora. Los mods oficiales siguen funcionando.",
      loadErrorTitle: "Los mods de la comunidad no se cargan",
      empty: "Ahora mismo no hay mods de la comunidad publicados.",
      appsLoadErrorTitle: "Las aplicaciones de la comunidad no se cargan",
      appsLoadError:
        "Las aplicaciones de la comunidad no se están cargando ahora. Las aplicaciones oficiales siguen funcionando.",
      appsEmpty: "Ahora mismo no hay aplicaciones de la comunidad publicadas.",
      retry: "Intentar de nuevo",
      share: "Copiar enlace",
      copied: "Enlace copiado",
      copyFailed: "Copia el enlace desde la barra de direcciones.",
      inspect: "Revisar en la terminal",
      homepage: "Página del creador",
      source: "Ver código fuente en GitHub",
    },
    report: {
      button: "Informar",
      title: "Informar sobre este mod",
      appTitle: "Informar sobre esta aplicación",
      body: "Cuéntanos qué pasó con {{name}}.",
      reasonLabel: "¿Qué está mal?",
      reasonPlaceholder: "Describe el problema con esta revisión.",
      reasonHint: "Omite las contraseñas y los datos privados.",
      send: "Enviar informe",
      sending: "Enviando…",
      cancel: "Cancelar",
      done: "Listo",
      sentTitle: "Gracias por informar",
      sentBody:
        "Revisaremos esta revisión. Informar no cambia tu copia instalada; elimina el mod en Agent-Native si no quieres conservarlo.",
      appSentBody:
        "Revisaremos este informe. Tu copia instalada permanecerá en tu ordenador hasta que la elimines.",
      error:
        "No pudimos enviar el informe. Tu texto sigue ahí; inténtalo de nuevo en un momento.",
      limit:
        "Hay demasiados informes ahora mismo. Tu texto sigue ahí; inténtalo más tarde.",
    },
    storeName: "Apps y mods",
    discover: "Descubrir",
    openInApp: "Abrir en la aplicación",
    openInAgentNative: "Abrir en Agent-Native",
    seeAllMods: "Ver todos los mods",
    trademarkNotice:
      "Todas las marcas pertenecen a sus respectivos propietarios. Los listados no implican afiliación ni respaldo.",
    seeAll: "Ver todo",
    featured: "Apps destacadas",
    creative: "Herramientas creativas",
    communication: "Comunicación",
    data: "Datos y diagramas",
    media: "Audio y vídeo",
    popularMods: "Mods populares",
    searchMods: "Buscar mods",
    viewDetails: "Ver",
    linuxOnly: "Solo para Linux",
    overview: "Resumen",
    sort: "Ordenar por",
    category: "Categoría",
    stars: "Estrellas de GitHub",
    name: "Nombre",
    productivity: "Productividad",
    documents: "Documentos y notas",
    utilities: "Navegadores y utilidades",
    develop: "Desarrollo",
    modsShelf: "Mods gratis",
    title: "Apps que se adaptan a cada persona.",
    tagline:
      "Apps gratuitas, incluidas apps de código abierto que puedes hacer tuyas. Dile a tu agente de IA qué cambiar o instala mods de la comunidad. Funciona con tu plan de Claude o ChatGPT.",
    demo: "Instala dos mods en FigCraft y pide a Claude una herramienta para editar solo el texto.",
    appsPageTitle: "Apps gratuitas, la mayoría de código abierto",
    browseAll: "Ver todas las aplicaciones",
    mods: "Mods gratuitos",
    framework:
      "Con el framework de Agent-Native, personas y agentes usan las mismas herramientas y datos para personalizar la aplicación juntos.",
    download: "Descargar para macOS",
    apps: "Aplicaciones",
    reviewHeading: "Análisis de {{app}}",
    reviews: "Análisis",
    intro:
      "Busca la app que usas para encontrar alternativas gratuitas. La mayoría son de código abierto y muchas permiten añadir funciones con mods.",
    search: "Buscar aplicaciones",
    results: "Resultados",
    more: "Más aplicaciones",
    clear: "Borrar búsqueda",
    make: "Crea una aplicación con el framework",
    templates: "Empieza con una plantilla funcional",
    begin: "Primeros pasos",
    all: "Todas las aplicaciones",
    get: "Descargar Agent-Native",
    source: "Ver código fuente",
    builtWith: "Creada con Agent-Native",
    explore: "Más por descubrir",
    open: "Abrir {{app}}",
    desktop: "Vista previa de escritorio",
    web: "Aplicación web",
    project: "Proyecto original",
    view: "Ver app",
    sidebarMod: "Fija chats y detecta respuestas de un vistazo.",
    pickerMod: "Señala al agente qué elemento de la página debe cambiar.",
    cornersMod: "Redondea menos las esquinas de botones y campos.",
    scrollMod: "Agarra las barras de desplazamiento con facilidad.",
    craftTagline: "Alternativa de código abierto a {{product}}",
    summaries: {
      handy:
        "Dicta en cualquier app con reconocimiento de voz en tu ordenador.",
      openwhispr: "Dicta texto o transcribe una grabación en tu equipo.",
      yogurt:
        "Graba llamadas y conviértelas en notas de reunión en tu ordenador.",
      meetily:
        "Convierte una grabación de reunión en una transcripción y un resumen.",
      hex: "Convierte voz a texto sin conexión con Hex.",
      opendesign: "Fija comentarios en partes concretas de un prototipo.",
      pireel: "Recorta clips, añade subtítulos y exporta un MP4.",
      presenton:
        "Prepara diapositivas a mano o con el modelo de IA que elijas.",

      anarlog: "Graba reuniones y toma notas.",
      kdenlive:
        "Edita vídeo en una línea de tiempo multipista en un Mac con chip de Apple.",
      audacity: "Limpia y corta pódcast, entrevistas y locuciones.",
      "chrome-devtools": "Inspecciona páginas locales en Chromium.",
      codeedit: "Edita proyectos en un editor nativo en Swift.",
      compositor: "Crea carteles y edita fotos por capas en un Mac.",
      helio: "Escribe melodías y acordes en una misma cuadrícula de notas.",
      immich: "Organiza fotos y vídeos en local en Linux x64.",
      lapce: "Edita código en un editor rápido escrito en Rust.",
      rscode:
        "Visual Studio Code reconstruido en Rust, con tus ajustes, atajos y extensiones de VS Code.",
      musescore: "Escribe partituras, escúchalas e imprime cada parte.",
      opendaw: "Crea ritmos y canciones con instrumentos integrados.",
      drawio: "Dibuja diagramas de flujo y de red sin conexión.",
      rustyfiles: "Un gestor de archivos rápido escrito en Rust.",
      storybook: "Previsualiza y ajusta componentes en tu Storybook local.",
      appflowy: "Planifica proyectos con notas y bases de datos.",
      dbeaver:
        "Explora tablas, ejecuta SQL y mueve datos entre bases de datos.",
      posthog: "Explora los paneles de tu proyecto de PostHog.",
      plannotator: "Anota planes y revisa cambios.",
      hyperframes:
        "Convierte páginas web en vídeos que puedes actualizar y reutilizar.",
      clips: "Graba tu pantalla y comparte un tutorial.",
      design: "Convierte una instrucción en un prototipo HTML que funciona.",
      mail: "Lee y responde correos desde tu bandeja de Gmail.",
      calendar: "Sincroniza el Calendario de Google que ya usas.",
      "super-productivity":
        "Planifica tareas y registra el tiempo sin conexión y sin cuenta.",
      readest: "Lee libros digitales, subraya y toma notas.",
      marimo: "Explora datos en un cuaderno reactivo de Python.",
      drawdb: "Diseña tablas de bases de datos y genera SQL.",
      figcraft: "Diseña interfaces y prototipos interactivos.",
      photocraft: "Edita fotos, máscaras y archivos PSD con capas.",
      vectorcraft: "Dibuja logotipos e iconos o convierte fotos en formas.",
      filmcraft: "Monta vídeos, mezcla el sonido y añade subtítulos.",
      lightcraft: "Compara tomas, elige tus favoritas y ajusta luz y color.",
      pdfcraft: "Combina PDF, gira páginas y elimina las que sobran.",
      effectcraft: "Anima títulos y combina efectos visuales por capas.",
      designcraft: "Maqueta libros, revistas e informes.",
      wordcraft: "Escribe informes y edita documentos de Word.",
      soundcraft: "Mezcla voces y música hasta tener un programa terminado.",
      deckcraft: "Edita diapositivas de PowerPoint y ensaya tu charla.",
      cadcraft: "Dibuja planos 2D y añade cotas precisas a archivos DXF.",
      gridcraft:
        "Crea presupuestos y gráficos de ventas en una hoja de cálculo.",
      texturecraft: "Pinta texturas sobre modelos 3D.",
      materialcraft: "Crea con bloques texturas repetibles para modelos 3D.",
      solidcraft:
        "Diseña piezas para impresión 3D a partir de bocetos acotados.",
      notecraft:
        "Escribe y dibuja notas. Tus páginas se quedan en la aplicación.",
      mailcraft:
        "Prueba el correo de ejemplo o importa archivos .eml y .mbox guardados. En un Mac, Get crea la edición para Mac.",
      artcraft: "Crea imágenes y vídeos con IA.",
      anicraft: "Anima vectores 2D.",
      fontcraft: "Compara y organiza fuentes.",
      loopcraft: "Programa ritmos y arregla canciones.",
      stencilcraft: "Diseña plantillas de corte.",
      opencode: "Escribe y edita código con el modelo de IA que elijas.",
      t3: "Claude Code y Codex en una sola app.",
      excalidraw:
        "Dibuja diagramas en una pizarra con aspecto de trazo a mano.",
      mermaid: "Convierte texto en diagramas de flujo y secuencia.",
      squoosh: "Comprime imágenes y compara la calidad.",
      jsoncrack: "Explora JSON como gráfico interactivo.",
      "actual-budget": "Planifica tu presupuesto mensual en tu ordenador.",
      stackedit: "Escribe Markdown con vista previa en vivo.",
      svgedit: "Dibuja iconos y edita SVG.",
      jspaint:
        "Haz bocetos y pixel art con las herramientas clásicas de Paint.",
      graphviz:
        "Convierte texto DOT en diagramas que se actualizan mientras escribes.",
      memos: "Apunta notas y encuéntralas por etiqueta.",
      "open-webui":
        "Chatea con modelos de IA en tu propio ordenador o de un proveedor que conectes.",
      zen: "Un navegador basado en Firefox con espacios de trabajo y vistas divididas.",
      syncthing:
        "Mantén tus carpetas sincronizadas con tus otros dispositivos, de forma privada.",
      openslide: "Crea y proyecta una presentación panorámica.",
      brave:
        "Bloquea anuncios y rastreadores para navegar más rápido y con más privacidad.",
      univer: "Ordena listas y calcula totales en tu Mac.",
      mailspring:
        "Lee el correo de varias cuentas en una bandeja de entrada rápida.",
      "code-server":
        "VS Code de código abierto que se ejecuta en tu navegador.",
      zed: "Un editor de código de código abierto y alto rendimiento.",
      ghostty: "Un terminal rápido con aceleración GPU y una interfaz nativa.",
      openclaw: "Un asistente de IA de código abierto en tu propio ordenador.",
      markmap: "Convierte esquemas en Markdown en mapas mentales interactivos.",
      worldmonitor:
        "Sigue noticias y eventos globales en un único mapa en vivo.",
      openpencil: "Abre archivos de Figma y edita una copia local.",
      sculta: "Modela piezas 3D y exporta a GLB, STL o STEP.",
      comfyui: "Guarda y reutiliza los pasos que crean una imagen con IA.",
      pixelorama: "Dibuja pixel art y anima sprites fotograma a fotograma.",
      opencut:
        "Edita vídeo en una línea de tiempo, con los archivos en tu dispositivo.",
    },
  },
  siteContent: {
    articlesMetaTitle: "Guías prácticas para trabajar con agentes de IA",
    articlesPage: "Página {{page}}",
    recipeWhen: "Cuándo",
    howOften: "Con qué frecuencia",
    filterRole: "Rol",
    filterAll: "Todos",
    filterEngineering: "Ingeniería",
    filterProduct: "Producto",
    filterDesign: "Diseño",
    filterMarketing: "Marketing",
    filterRevops: "RevOps",
    filterSales: "Ventas",
    filterFounders: "Fundadores",
    filterFinance: "Finanzas",
    filterEmpty: "Ningún caso de uso coincide con estos filtros.",
    filterClear: "Borrar filtros",
    browseArticles:
      "O explora los {{articles}} para encontrar plantillas y guías prácticas.",
    articlesLink: "artículos",
    whatYouUse: "Qué usas",
    usedFor: "Para",
    whereItBreaks: "Dónde falla",
    updatedDate: "Actualizado el {{date}}",
    publishedDate: "Publicado el {{date}}",
    useCases: "Casos de uso",
    useCasesDescription: "Páginas para tareas recurrentes, por app",
    useCasesTitle:
      "Trabajo recurrente, realizado con una app Agent-Native y tu agente de IA",
    useCasesIntro:
      "Elige el trabajo que haces una y otra vez, o explora los {{articles}} para encontrar plantillas y guías prácticas.",
    articles: "Artículos",
    articlesIntro:
      "Experimentos con herramientas de codificación con IA y ayuda paso a paso con las reuniones, los informes y las presentaciones que haces cada semana.",
    articleCount_one: "{{count}} artículo",
    articleCount_many: "{{count}} de artículos",
    articleCount_other: "{{count}} artículos",
    copyPage: "Copiar página",
    enlargeImage: "Ampliar imagen",
    closeImage: "Cerrar imagen",
    copyPrompt: "Copiar prompt",
    promptHint: "Pega el prompt en el cuadro de prompt de {{app}}.",
    copyLink: "Copiar enlace",
    copied: "Copiado",
    copyFailed: "No se pudo copiar. Inténtalo de nuevo.",
    breadcrumb: "Ruta de navegación",
    readTime_one: "{{count}} min de lectura",
    readTime_many: "{{count}} min de lectura",
    readTime_other: "{{count}} min de lectura",
    partOf: "Parte de:",
    moreArticles: "Más artículos de {{category}}",
    genericMore: "Más artículos",
    showMore: "Mostrar más artículos",
    topics: {
      clips:
        "Grabaciones de pantalla, reuniones y dictado que tu agente de IA puede usar",
      design: "Prototipos interactivos con tu agente de IA",
      slides: "Presentaciones acordes con tu marca con tu agente de IA",
      plans:
        "Planes visuales y resúmenes para tu agente de programación con IA",
      analytics: "Preguntas en lenguaje natural, gráficos y paneles",
    },
  },
  agentChat: {
    setup: {
      providerStatusUnavailable: "No se pudo confirmar que la IA esté lista.",
    },
    common: { retry: "Reintentar" },
  },
  language: {
    label: "Idioma",
    system: "Sistema",
    systemDescription: "Usar el idioma del navegador",
    suggestionTitle: "¿Leer esta página en {{language}}?",
    suggestionDescription: "El idioma de tu navegador es {{language}}.",
    suggestionSwitch: "Cambiar a {{language}}",
    suggestionKeepEnglish: "Mantener inglés",
  },
  header: {
    docs: "Documentos",
    templates: "Apps",
    download: "Descargar",
    skills: "Habilidades",
    searchAria: "Buscar en la documentación",
    searchPlaceholder: "Buscar docs...",
    askAssistant: "Preguntar a la IA",
    toggleNavigation: "Abrir o cerrar navegación",
    copyLogoSvg: "Copiar SVG del logotipo",
    copyWordmark: "Copiar logotipo textual",
    brandAssets: "Recursos de marca",
    tryNow: "Probar ahora",
  },
  footer: {
    download: "Descargar",
    pricing: "Precios",
    brand: "Marca",
    privacy: "Privacidad",
    terms: "Términos",
  },
  feedback: {
    gradeRule:
      "Se necesitan 3 opiniones de primera mano para dar una nota. De 3 a 9 es una muestra pequeña. Con menos de 3, las opiniones no cuentan para la nota global.",
    fileRule:
      "Usamos archivos publicados por otras personas. Si no hay proyectos publicados en un formato, creamos diez en la aplicación original y lo indicamos.",
    smallSample: "muestra pequeña",
    noPublic: "Aún no hay reseñas públicas",
    onlyOne: "Solo hay 1 reseña pública",
    onlyTwo: "Solo hay 2 reseñas públicas",
    label: "Comentarios",
    placeholder: "Cuéntanos qué mejoraría esta documentación.",
    title: "Lo que dicen los usuarios sobre {{name}}",
    from: "De {{sources}}",
    sourcesMethod: "Metodología y fuentes",
    evidence: "Leer las publicaciones",
    love: "A los usuarios les encanta",
    miss: "Lo que echan en falta los usuarios",
    barPositive: "positivos",
    barMixed: "mixtos",
    barNegative: "negativos",
    countedOne:
      "Una persona compartió su experiencia. Para dar una nota hacen falta {{reportsNeeded}} testimonios.",
    countedMany:
      "{{count}} testimonios de primera mano. Para dar una nota hacen falta {{reportsNeeded}}.",
    reportsCount: "{{total}} testimonios",
    reportsCountOne: "{{total}} testimonio",
    twoRecent:
      "Encontramos dos testimonios recientes de primera mano, insuficientes para dar una nota.",
    mobileReports:
      "De los {{total}} testimonios, {{mobile}} son sobre la aplicación para iPhone y iPad.",
    newerOnComputer:
      "Los informes sobre iPhone y iPad son los más antiguos. Los más recientes tratan sobre todo del uso en un ordenador o en la web.",
    macLaunch:
      "Los dos informes negativos son de personas cuyo Mac no pudo abrirla (macOS Sequoia).",
    alternativeToSince2023:
      "Sus informes de AlternativeTo son de 2023 en adelante.",
    ownVideo: "Contado a partir de comentarios en nuestro propio video.",
    rustyFilesPlatforms:
      "De los 92 comentarios, 35 son de usuarios de Windows y uno de alguien que usó RustyFiles tanto en Windows como en Mac. Los otros 56 no indican el sistema, así que estos comentarios dicen poco sobre la versión para Mac.",
    trackerVerdicts:
      "La mayoría de estos informes vienen del propio gestor de incidencias del proyecto en GitHub, al que la gente acude sobre todo con problemas. No se cuentan los informes de fallos y errores sin un juicio general.",
    trackerEarly:
      "La mayoría de estos informes vienen del propio gestor de incidencias del proyecto en GitHub, al que la gente acude sobre todo con problemas. No se cuentan los informes de fallos y errores sin un juicio general. Tratan de versiones tempranas, casi todas de la 0.1 a la 0.4, de noviembre y diciembre de 2026.",
    noneFound: "No encontramos testimonios de primera mano para dar una nota.",
    designSearch:
      "No encontramos testimonios recientes de primera mano de personas ajenas al equipo de Agent-Native.",
    noReports: "No se contó ninguna publicación en esta muestra.",
    fewReports: "Una nota necesita {{reportsNeeded}} publicaciones.",
  },
  demoVideo: {
    visualPlanningAria: "Demo de planificación visual de Agent-Native",
  },
  docBlocks: {
    blockLabel: "Bloque {{alias}}",
    unknownBlockType: "tipo de bloque desconocido",
  },
  theme: {
    light: "claro",
    dark: "oscuro",
    toggle: "Cambiar tema",
    label: "Tema: {{theme}}",
  },
  docs: {
    app: "App",
    navigateAria: "Navegar por docs",
    pages: "Páginas",
    onThisPage: "En esta página",
    copyMarkdown: "Copiar doc como Markdown",
    copiedMarkdown: "Markdown copiado",
    copyMarkdownError: "No se pudo copiar Markdown",
    previous: "Anterior",
    next: "Siguiente",
    draftLabel: "Borrador",
    draftDescription:
      "Esta página está en construcción. El contenido puede estar incompleto o sujeto a cambios antes de su publicación.",
    translationLabel: "Traducción automática",
    translationDescription:
      "Esta página se tradujo automáticamente y puede no ser del todo precisa.",
    translationViewOriginal: "Ver el original en inglés",
  },
  search: {
    dialogLabel: "Buscar",
    placeholder: "Buscar…",
    empty: "Busca apps, mods y documentación",
    loading: "Buscando en la documentación…",
    toggleChatSidebar: "Alternar barra lateral del chat",
    loadError: "No se pudo cargar la búsqueda. Inténtalo de nuevo.",
    retry: "Intentar de nuevo",
    noResults: 'No se encontraron resultados para "{{query}}"',
    browseAllDocs: "Ver toda la documentación",
    navigate: "navegar",
    open: "abrir",
    close: "cerrar",
  },
  agent: {
    emptyState: "Pregúntame cualquier cosa sobre Agent-Native",
    suggestionGettingStarted: "¿Cómo empiezo con Agent-Native?",
    suggestionActions: "¿Cómo funcionan las actions?",
    suggestionPolling: "Explícame el modelo de sincronización por polling",
    suggestionDeploy: "¿Cómo despliego a producción?",
  },
  errors: {
    loadingLatest: "Cargando la versión más reciente...",
    notFoundTitle: "Página no encontrada",
    notFoundBody: "La página que buscas no existe o se movió.",
    goHome: "Ir al inicio",
    refresh: "Actualizar la página",
    readDocs: "Leer la documentación",
    genericTitle: "Algo salió mal",
    genericBody: "Ocurrió un error inesperado.",
    sendFeedback: "Enviar comentarios",
    feedbackPlaceholder:
      "Describe qué pasó antes de que apareciera este error de Docs.",
    openGitHubIssue: "Abrir issue en GitHub",
  },
  home: {
    hero: {
      titleLine1: "El framework para",
      titleAccent: "apps agentic",
      body: "No elijas entre apps o agentes. Las apps Agent-Native son ambas cosas.",
      primaryCta: "Probar una app",
      secondaryCta: "Leer la documentación",
    },
    code: {
      quickStartComment: "Crea una app con un comando",
      skillInstallComment:
        "Añade planificación Agent-Native a un coding agent que ya uses",
      frameworkComment:
        "Un action impulsa el agent, la UI, HTTP, MCP, A2A y CLI.",
      frameworkDescription: "Di hola desde el app-agent loop local.",
    },
    actionSurface: {
      eyebrow: "Profundamente agentic, no solo IA pegada",
      title: "Una acción te da toda la superficie",
      body: "Define una operación una vez. Agent-Native la convierte en acción de UI, herramienta del agent, endpoint HTTP, superficie MCP/A2A, comando CLI, permiso acotado y registro de auditoría.",
      buildAction: "Crear una acción",
      benefits: {
        oneActionDefinition: {
          title: "Una sola definición de acción",
          body: "UI, agent, HTTP, MCP, A2A y CLI llaman la misma operación.",
        },
        scopedByDefault: {
          title: "Con alcance por defecto",
          body: "Auth, sharing, governance y audit logs acompañan al trabajo.",
        },
        headedOrHeadless: {
          title: "Apps, automatizaciones y agents",
          body: "Ejecuta la misma operación desde chat, UI, tareas programadas, colas, agents externos o scripts.",
        },
        contextRichInput: {
          title: "Entrada rica en contexto",
          body: "Chat, voz, skills, instrucciones y estado de UI siguen en el circuito.",
        },
        openAgentProtocols: {
          title: "Protocolos abiertos de agent",
          body: "A2A, MCP, MCP apps y agents externos son primitivas del framework.",
        },
        observableByDesign: {
          title: "Observable por diseño",
          body: "Trazas, evals, feedback e historial de auditoría hacen inspeccionable el trabajo del agent.",
        },
      },
    },
    modules: {
      pageEyebrow: "Framework modular",
      title: "Módulos integrados para apps agentic",
      body: "Piezas verificadas por humanos para las partes de producción que los agents no deberían inventar desde cero. Úsalas tal cual, inspecciona el código o reemplaza el módulo cuando tu app necesite algo distinto.",
      pageBody:
        "Agent-Native incluye piezas verificadas por humanos para el trabajo de producción que los agents no deberían improvisar desde cero. Úsalas tal cual, revisa el código o reemplaza el módulo cuando tu producto necesite algo distinto.",
      viewAll: "Ver todos los módulos",
      browseApps: "Explorar apps creadas con módulos",
      items: {
        autoStateSyncing: {
          title: "Sincronización automática de estado",
          body: "Los cambios del agent actualizan la UI, y el estado de la UI sigue visible para el agent sin otro puente.",
        },
        actions: {
          title: "Acciones",
          body: "Define el trabajo una vez y úsalo desde UI, agent, HTTP, MCP, A2A y CLI.",
        },
        sqlStateOrm: {
          title: "Estado de PostgreSQL y ORM",
          body: "Datos duraderos de app, estado de aplicación, migraciones y esquemas de PostgreSQL/PGlite.",
        },
        dbAdmin: {
          title: "Admin de base de datos",
          body: "Esquemas legibles para agents, superficies de consulta, migraciones y herramientas admin sin un back office propio.",
        },
        authGovernance: {
          title: "Auth y gobernanza",
          body: "Login, organizaciones, multi-tenancy, permisos, aprobaciones y hooks de política.",
        },
        sharing: {
          title: "Compartir",
          body: "Enlaces compartidos, acceso acotado, recursos públicos o privados, comentarios y superficies de revisión.",
        },
        realtimeCollaboration: {
          title: "Colaboración en tiempo real",
          body: "Edición multiusuario, presencia en vivo, UI optimista y reconciliación respaldada por servidor.",
        },
        agentInteroperability: {
          title: "Interoperabilidad de agents",
          body: "A2A, MCP, MCP apps, agents externos, harness agents y handoffs entre apps.",
        },
        automationsQueues: {
          title: "Automatizaciones y colas",
          body: "Trabajo por eventos, tareas programadas, background runs y mutaciones fiables.",
        },
        agentUiSurface: {
          title: "Superficie de UI del agent",
          body: "Chat, skills, instrucciones, UI generativa, entrada de voz y contexto visible para el agent.",
        },
        observability: {
          title: "Observabilidad",
          body: "Trazas, evals, feedback, experimentos y prueba de lo que los agents afirmaron hacer.",
        },
        workspaces: {
          title: "Workspaces",
          body: "Apps agentic componibles que se descubren entre sí y coordinan por A2A.",
        },
        sourceOwnership: {
          title: "Propiedad del código fuente",
          body: "Docs y código viven donde los agents pueden inspeccionarlos, poseerlos, expulsarlos, parchearlos o reemplazarlos.",
        },
        auditLogs: {
          title: "Registros de auditoría",
          body: "Un registro duradero de cambios humanos y de agents, limitado a los recursos que los usuarios pueden acceder.",
        },
      },
    },
    framework: {
      title: "El framework para apps agent-native",
      body1:
        "Agent-Native es un framework open source para crear agentic applications: empieza con Chat, define actions compartidas y luego añade UI, jobs y colaboración alrededor del mismo estado.",
      body2:
        "Usa PGlite local o PostgreSQL alojado, tu proveedor de hosting, stack de modelos y código de app.",
      cta: "Leer la guía del framework",
      primitives: {
        actions: {
          title: "Acciones",
          description:
            "Define el trabajo una vez. Úsalo desde agent, UI, API, MCP y A2A.",
        },
        sharedState: {
          title: "Estado compartido",
          description:
            "El estado de app respaldado por SQL mantiene sincronizados a personas, agents y sesiones.",
        },
        agentRuntime: {
          title: "Runtime de agent",
          description:
            "El app-agent loop, las tools, skills, memory, jobs y observabilidad se entregan juntos.",
        },
        postgresSpecific: {
          title: "Específico de PostgreSQL",
          description:
            "Usa los asistentes de esquema de PostgreSQL del marco con PGlite local o Postgres alojado en cualquier host compatible con Nitro.",
        },
      },
    },
    templates: {
      title: "Prueba una app Agent-Native",
      eyebrow:
        "Empieza con una app funcional y deja que el agente la evolucione.",
      cta: "Ver apps",
    },
    skills: {
      title: "Pruébalo con un skill",
      body: "Añade planificación visual y PR recaps a Claude Code, Codex, Cursor, Pi, OpenCode o VS Code con un solo comando.",
      planBody:
        "Planes revisables con diagramas, wireframes, mapas de archivos y comentarios antes de cambiar código.",
      recapBody:
        "Un resumen visual de un PR o diff para que los reviewers vean la forma antes de las líneas crudas.",
      cta: "Explorar la guía de Skills",
    },
    connected: {
      title: "Agents y UI, completamente conectados",
      body: "El agent y la UI son ciudadanos iguales del mismo sistema. Cada action funciona en ambas direcciones: haz clic o pídelo.",
      tabs: {
        agentSees: {
          title: "El agent lo ve todo",
          description:
            "Puede leer y actualizar cualquier UI, cualquier dato y cualquier estado de la aplicación.",
        },
        uiTalks: {
          title: "La UI habla con el agent",
          description:
            "Botones, formularios y workflows envían contenido estructurado al agent, creando flujos guiados que pasan por el agent, incluidos skills, rules e instructions.",
        },
        agentUpdates: {
          title: "El agent actualiza su propio código",
          description:
            "Puede modificar la app para cambiar features y funcionalidad. Tus tools mejoran con el tiempo.",
        },
        everything: {
          title: "Todo funciona en ambas direcciones",
          description:
            "Cada action disponible en la UI también está disponible para el agent. Puedes hacer clic para hacer algo o pedirle al agent que lo haga.",
        },
      },
    },
    comparison: {
      titleLine1: "No elijas entre apps o agents.",
      titleAccent: "Las apps agent-native son ambas.",
      columns: {
        saas: "Herramientas SaaS",
        agents: "AI Agents crudos",
        internal: "Herramientas internas",
        native: "App Agent-Native",
      },
      rows: {
        ui: "UI",
        ai: "AI",
        customization: "Personalización",
        ownership: "Propiedad",
      },
      cells: {
        polishedButRigid: "Pulidas pero rígidas",
        none: "Ninguna",
        mixedQuality: "Calidad irregular",
        fullUi: "UI completa, personaliza y listo",
        boltedOn: "Añadida encima",
        powerful: "Potente",
        shallowlyConnected: "Conexión superficial",
        agentFirst: "Agent-first, integrada",
        cant: "No se puede",
        instructionsAndSkills: "Instructions y skills",
        fullHighMaintenance: "Completa, pero de alto mantenimiento",
        agentModifies: "El Agent modifica la app",
        rented: "Alquilada",
        somewhatYours: "Algo tuya",
        youOwnCode: "El código es tuyo",
      },
    },
    quickStart: {
      title: "Empieza con un comando",
      body: "Un comando crea una app local chat-first respaldada por actions, durable threads y PGlite. Usa `--headless` solo para workflows automation-first sin UI de navegador todavía.",
    },
    finalCta: {
      title: "Software construido para la era agentic",
      body: "Empieza con un comando o un durable action, pásalo por el app-agent loop y luego hazlo crecer hasta UI, jobs y colaboración sin reescribir la operación. Open source. Cloneable SaaS. Tuyo.",
      primaryCta: "Probar una app",
      secondaryCta: "Leer la documentación",
      githubCta: "Ver en GitHub",
    },
    batteries: {
      titleLine1: "Todo incluido,",
      titleLine2: "probado en batalla",
      body: "En lugar de partir de un prompt en blanco y código improvisado, Agent-Native ofrece a los agentes piezas probadas y buenas prácticas para crear software real.",
      browseToolkits: "Explorar toolkits",
    },
    featureCloud: {
      notifications: "Notificaciones",
      recurringJobs: "Tareas recurrentes",
      actions: "Acciones",
      agentTeams: "Equipos de agentes",
      monorepos: "Monorrepos",
      permissions: "Permisos",
      rbac: "RBAC",
      organizations: "Organizaciones",
      workspaceSecrets: "Secretos del workspace",
      docsSearch: "Búsqueda en docs",
      sourceSearch: "Búsqueda en código",
      contextAwareness: "Conciencia de contexto",
      observability: "Observabilidad",
      realtimeSync: "Sincronización en tiempo real",
      sqlState: "Estado SQL",
      multiTenancy: "multiinquilino",
      dataLoaders: "Cargadores de datos",
      liveQueries: "Consultas en vivo",
      agentInstructions: "Instrucciones del agente",
      providerGrants: "Subvenciones de proveedores",
      comments: "Comentarios",
      reviewLinks: "Enlaces de revisión",
      privacyControls: "Controles de privacidad",
      skills: "Habilidades",
      security: "Seguridad",
      auditLogs: "Registros de auditoría",
      workspaces: "Espacios de trabajo",
      voiceInput: "Entrada de voz",
      mcpApps: "MCP aplicaciones",
      generativeUi: "Interfaz generativa",
      toolCalls: "Llamadas a herramientas",
      agentSidebar: "Barra lateral del agente",
      sharedActions: "Acciones compartidas",
      uiSurfaces: "UI superficies",
      i18n: "i18n",
      mcpAuth: "MCP Autenticación",
      battleTestedComponents: "Bloques probados",
      mcpA2a: "MCP + A2A",
      externalAgents: "Agentes externos",
      a2aHandoffs: "A2A traspasos",
      humanHandoff: "Traspaso humano",
      agentContext: "Contexto del agente",
      durableResume: "Reanudación duradera",
      extensions: "Extensiones",
      sharingPrivacy: "Compartir y privacidad",
      realTimeCollaboration: "Colaboración en tiempo real",
      sso: "SSO",
      oauth: "OAuth",
      mcpServers: "MCP servidores",
      scopedAccess: "Acceso con alcance",
      dbAdapters: "adaptadores de bases de datos",
      auth: "autenticación",
      approvals: "Aprobaciones",
      automations: "Automatizaciones",
      governance: "Gobernanza",
      jobs: "Empleos",
      agUi: "AG-UI",
      dispatch: "Dispatch",
      backgroundRuns: "Ejecuciones en segundo plano",
      rateLimits: "Límites de tarifas",
      queues: "Colas",
      cronSchedules: "Horarios cron",
      analytics: "Analitica",
      experiments: "experimentos",
      feedbackLoops: "Bucles de retroalimentación",
      fileUploads: "Cargas de archivos",
      evals: "evaluaciones",
      templates: "Apps",
      providerApis: "Proveedor APIs",
      agentWebSurfaces: "Superficies web de agentes",
      templateSkills: "Habilidades de app",
      oneClickForks: "Creación de apps con un clic",
      localFileMode: "Modo de archivo local",
      memory: "Memoria",
      webhooks: "Ganchos web",
      http: "HTTP",
      selfEditingCode: "Código de autoedición",
      cli: "CLI",
      crossAppSso: "Aplicación cruzada SSO",
      schemaMigrations: "Migraciones de esquemas",
      hostedDeploys: "Implementaciones alojadas",
      environmentSetup: "Configuración del entorno",
      oauthCallbacks: "OAuth devoluciones de llamada",
      exports: "Exportaciones",
      dashboards: "Paneles de control",
    },
  },
  common: {
    copied: "copiado",
    copyFailed: "No se pudo copiar",
    copyCommand: "Copiar comando",
    copyCode: "Copiar código",
    tryIt: "Probar",
    customizeIt: "Personalizar",
    editOnline: "Editar en línea",
    runLocally: "Ejecutar localmente",
    viewDocs: "Ver docs",
    source: "Fuente",
    readDocs: "Lea los documentos",
    signIn: "Iniciar sesión",
    tryTemplateFree: "Prueba {{name}} gratis",
    designForFree: "Diseña gratis",
    recordForFree: "Graba gratis",
    getStarted: "Comenzar",
    freeAndOpenSource: "100 % gratis • código abierto",
    viewAllApps: "Ver todas las aplicaciones",
  },
  homepage: {
    apps: {
      title: "Aplicaciones creadas con Agent-Native",
      compare: "Comparar con Next.js, Remix y Astro",
    },
    hero: {
      title: "El framework para apps que se adaptan a cada usuario",
      bodyLine1:
        "Con mods, cada persona puede hacer suya cualquier parte de tu app.",
      bodyLine2: "Usa tu propio LLM. Despliega donde quieras.",
      tryAnApp: "Probar una app",
    },
    install: {
      copyCommand: "Copiar comando de instalación",
    },
    mods: {
      title: "Personaliza lo que quieras con mods",
      body: "Comparte el código de tu app y cualquiera podrá cambiar su aspecto, reorganizarla y añadir funciones que nunca se te habían ocurrido. Basta con describirle a un agente de IA lo que se quiere, o añadir un mod creado por otra persona. Un mod cambia el código de la propia app, así que se puede modificar cualquier parte.",
      link: "Cómo crear un mod",
      original: "La app de calendario original",
      versions: {
        family: "Calendario para una familia",
        freelancer: "Calendario para trabajar por cuenta propia",
        day: "Calendario para ver un solo día",
      },
    },
    actions: {
      title: "Una acción impulsa cada superficie",
      bodyLine1: "Define una capacidad una vez con defineAction().",
      bodyLine2:
        "Tu agente, la UI, los clientes HTTP y las integraciones usan el mismo código.",
      diagramAlt:
        "Una acción impulsa la UI, MCP, el chat del agente, A2A, HTTP API y CLI",
    },
    builtIn: {
      title: "Todo lo que necesita tu agente",
      body: "UI, contexto, datos, permisos e infraestructura, ya conectados entre sí.",
      pillars: {
        screens: {
          title: "UI completa",
          body: "Dale a los usuarios pantallas familiares para explorar, editar y revisar el trabajo.",
        },
        agentChat: {
          title: "Chat de agente integrado",
          body: "Deja que los usuarios deleguen trabajo, hagan preguntas y revisen resultados en la misma UI.",
        },
        sharedState: {
          title: "Estado de aplicación compartido",
          body: "El agente sabe qué están viendo, seleccionando y editando los usuarios.",
        },
        sharedSql: {
          title: "Datos compartidos de PostgreSQL",
          body: "Usuarios y agentes leen y actualizan la misma fuente de verdad.",
        },
        skillsMemory: {
          title: "Habilidades y memoria",
          body: "Dale a los agentes experiencia reutilizable y contexto persistente.",
        },
        automations: {
          title: "Automatizaciones",
          body: "Ejecuta trabajo del agente automáticamente según horarios o eventos.",
        },
        agentTeams: {
          title: "Equipos de agentes",
          body: "Delega trabajo a agentes especializados en el mismo espacio de trabajo o entre agentes conectados.",
        },
        auth: {
          title: "Autenticación y organizaciones",
          body: "El inicio de sesión, las cuentas de usuario y la membresía de organización están integrados.",
        },
        sharing: {
          title: "Compartir y permisos",
          body: "Controla quién puede ver, comentar, editar o gestionar lo que se comparte.",
        },
      },
    },
    stack: {
      title: "Usa tu propio stack",
      body: "Agent-Native es TypeScript de código abierto. Elige tu modelo, tu base de datos PostgreSQL y tu hosting, y conserva el código de la aplicación en tu repositorio.",
      integrations: "Ver todas las integraciones",
    },
    showcase: {
      scrollLeft: "Desplazar apps a la izquierda",
      scrollRight: "Desplazar apps a la derecha",
    },
    bottomCta: {
      title: "Crea tu primera app",
      body: "El agente y la UI comparten las mismas capacidades. Usa tu propio LLM y despliega donde quieras.",
    },
    footer: {
      tagline: "Apps que se adaptan a cada persona.",
      framework: "Framework",
      resources: "Recursos",
      community: "Comunidad",
      company: "Empresa",
      overview: "Descripción general",
      docs: "Documentación",
      download: "Descargar",
      apps: "Apps",
      privacyPolicy: "Política de privacidad",
      saasTerms: "Términos de SaaS",
      legalResources: "Recursos legales",
    },
  },
  gettingStarted: {
    tabs: {
      label: "Elige cómo crear",
      local: "Crear localmente",
      localDescription: "Usa la CLI para crear en tu equipo.",
      cloud: "Crear en la nube",
      cloudDescription: "Crea en el navegador con Builder.io.",
    },
    cloud: {
      intro:
        "Crea las mismas aplicaciones sin instalar nada. Describe lo que quieres y el agente escribe y ejecuta el código en un espacio de trabajo alojado por Builder.",
      stepOneTitle: "Crea una cuenta de Builder",
      stepOneBody:
        "Usa tu cuenta de Builder para crear en el navegador. Empieza gratis y sin aportar claves de API.",
      stepTwoTitle: "Escribe tu prompt",
      stepTwoBody:
        "Describe en lenguaje sencillo lo que quieres crear y el agente lo hará por ti.",
      stepThreeTitle: "Publica",
      stepThreeBody:
        "Cuando estés listo, publica tu agente y su UI con un clic en Builder.",
    },
  },
  templatesPage: {
    launchApps: {
      mail: {
        name: "Correo",
        description: "Lee y responde correos desde tu bandeja de Gmail.",
      },
      calendar: {
        name: "Calendario",
        description: "Sincroniza el Calendario de Google que ya usas.",
      },
      content: {
        name: "Documentos",
        description: "Sincroniza páginas de tu espacio de Notion.",
      },
      "team-chat": {
        name: "Chat de equipo",
        description: "Conecta el espacio de Slack de tu equipo.",
      },
      design: {
        name: "Diseño",
        description: "Convierte una idea en un prototipo interactivo.",
      },
      clips: {
        name: "Clips",
        description: "Graba tu pantalla y comparte la explicación.",
      },
    },
    title: "Aplicaciones nativas del agente de código abierto de su propiedad",
    eyebrow:
      "Empieza con una app funcional y deja que el agente la evolucione.",
    body: "Puedes personalizarlo todo.",
    firstPartyTitle: "Creado por Agent-Native",
    downloadDesktopApp: "Descargar la aplicación de escritorio",
    legacyApps: "Apps anteriores",
    community:
      "¿Prefieres una app en blanco? Empieza desde cero con la guía del framework.",
    createYourOwn: "Empezar desde cero",
    communityTitle: "Aplicaciones de la comunidad",
    communityDescription:
      "Descubre aplicaciones mantenidas por sus autores. Prueba una versión alojada cuando esté disponible o revisa el código fuente y personalízala.",
    submitCommunityTemplate: "Enviar una aplicación",
    communityEmpty:
      "El catálogo de la comunidad está abierto. Publica una aplicación Agent-Native enfocada y envíala al catálogo.",
    publishGuide: "Leer la guía de publicación",
    communityTrust:
      "Las aplicaciones de la comunidad son código de terceros. Revisa el código fuente, la licencia, las dependencias y los scripts de instalación antes de ejecutarlas.",
    copyCommunityInstallCommand: "Copiar comando de instalación",
    viewRepository: "Ver repositorio",
    tryCommunityDemo: "Probar demo",
    customizeDescription: "Usa esta app como punto de partida.",
    customizeOnline: "En línea",
    customizeOnlineBadge: "Unirse a la lista de espera",
    customizeLocally: "Local",
    newerAppNote:
      "La aplicación de escritorio abre una versión más reciente de {{name}}, independiente de esta plantilla.",
    communityNew: "Nueva",
    communityComingSoon: "Próximamente",
    communityGithubStars: "{{count}} estrellas en GitHub",
    tryCommunityApp: "Probar aplicación",
    viewCommunitySource: "Ver código fuente",
    communityEyebrow: "Aplicación de la comunidad",
    communityScreenshots: "Capturas de pantalla",
    previousScreenshot: "Captura anterior",
    nextScreenshot: "Siguiente captura",
    communityNoScreenshots:
      "Las capturas aparecerán aquí después de la revisión.",
    communityScreenshotAlt: "Captura de {{name}} {{index}}",
    communityNoHostedVersion:
      "La versión alojada estará disponible pronto. Sigue el desarrollo desde el código fuente.",
    communitySubmissionTitle: "Comparte una aplicación de la comunidad",
    communitySubmissionDescription:
      "Cuéntanos dónde encontrar tu aplicación y qué hace. Revisaremos los datos antes de publicar la ficha.",
    communitySubmissionName: "Nombre de la aplicación",
    communitySubmissionNamePlaceholder: "Centro de atención al cliente",
    communitySubmissionUrl: "URL de la aplicación",
    communitySubmissionUrlPlaceholder: "example.com",
    communitySubmissionDescriptionLabel: "Descripción",
    communitySubmissionDescriptionPlaceholder:
      "¿Qué hace la aplicación y para quién es?",
    communitySubmissionRepository: "Repositorio de GitHub (opcional)",
    communitySubmissionRepositoryPlaceholder: "github.com/owner/repository",
    communitySubmissionScreenshots: "Capturas (opcional)",
    communitySubmissionScreenshotsPlaceholder: "Arrastra hasta 5 imágenes aquí",
    communitySubmissionScreenshotDropHint:
      "PNG, JPG o WebP. Máximo 1,5 MB cada una.",
    communitySubmissionScreenshotSlot: "Captura {{index}}",
    communitySubmissionScreenshotsAdd: "Añadir capturas",
    communitySubmissionScreenshotsCount: "{{count}} / 5 seleccionadas",
    communitySubmissionScreenshotRemove: "Eliminar captura {{index}}",
    communitySubmissionSubmit: "Enviar aplicación",
    communitySubmissionReady:
      "Gracias. Revisaremos tu aplicación antes de publicarla.",
    communitySubmissionNameError: "Introduce un nombre para la aplicación.",
    communitySubmissionDescriptionError: "Añade una descripción breve.",
    communitySubmissionUrlError:
      "Introduce un enlace válido, como example.com.",
    communitySubmissionRepositoryError:
      "Introduce un enlace a un repositorio de GitHub.",
    communitySubmissionScreenshotsError:
      "Usa imágenes PNG, JPG o WebP de hasta 1,5 MB cada una, con un máximo de 5 imágenes.",
    communitySubmissionSubmitError:
      "No se pudo enviar ahora. Revisa los campos marcados e inténtalo de nuevo.",
    communitySubmissionSubmitting: "Enviando…",
  },
  buildFromScratch: {
    title: "Crear desde cero",
    description:
      "Empieza con la guía del framework o crea en línea con el agente de programación en la nube de Builder.io.",
    readDocs: "Leer documentación",
    buildOnline: "Crear en línea",
    popoverTitle: "Crear en el navegador",
    popoverBody:
      "Genera rápidamente apps agent-native en la nube con Builder.io.",
    waitlistBody:
      "Builder.io puede crear y personalizar una app agent-native en la nube: acciones, autenticación, estado SQL y chat del agente incluidos. Únete a la lista de espera para acceso anticipado.",
    emailLabel: "Correo electrónico",
    emailPlaceholder: "tu@empresa.com",
    joinWaitlist: "Unirse a la lista de espera",
    joining: "Uniéndose…",
    joined:
      "Ya estás en la lista de espera. Te enviaremos un correo cuando se abra el acceso para crear en línea.",
    invalidEmail: "Introduce un correo electrónico válido.",
    submitError: "No se pudo unir a la lista de espera. Inténtalo de nuevo.",
    waitlistUnavailable:
      "Las inscripciones en la lista de espera aún no están disponibles en este entorno. Prueba en su lugar el sitio de documentación alojado.",
    launchBuilder: "Abrir Builder",
    newAppPrompt: "Crea una nueva app Agent-Native.",
    customizeTemplatePrompt:
      "Personaliza la plantilla Agent-Native {{template}} para mi flujo de trabajo.",
  },
  templateCard: {
    pasteIntoTerminal: "Pega en tu terminal.",
    newToCli: "¿Nuevo en CLI?",
    screenshotAlt: "{{name}} captura de pantalla de la app",
  },
  templateDetail: {
    allTemplates: "Todas las apps",
    notFoundMetaTitle: "App no encontrada — Agent-Native",
    notFoundTitle: "App no encontrada",
    notFoundBody:
      "Explore el catálogo de apps para encontrar una aplicación disponible.",
    badge: "Agent-Native {{name}}",
    title: "App {{name}}",
  },
  templates: {
    clips: {
      replaces: "Reemplaza o amplía Loom, Granola y Wisprflow",
      description:
        "Graba tu pantalla, reuniones y notas de voz para que los agentes entiendan lo ocurrido y actúen.",
    },
    plan: {
      replaces:
        "Modo de plan visual para Codex, Claude Code y agentes de código",
      description:
        "Instala planificación visual como skill respaldada por una app. Tu agente de código puede abrir planes estructurados con diagramas, wireframes, prototipos, anotaciones, comentarios y enlaces de revisión.",
    },
    design: {
      replaces: "Estudio de diseño de Agent-Native",
      description:
        "Convierte instrucciones en diseños interactivos que siguen tu sistema de diseño mientras el agente perfecciona cada pantalla según tus comentarios.",
    },
    content: {
      replaces: "Reemplaza o aumenta Obsidian por MDX, Notion, Google Docs",
      description:
        "Trabaja con tus documentos mientras un agente redacta con tu voz, crea contenido interactivo y publica en tu sitio.",
    },
    slides: {
      replaces: "Reemplaza o aumenta Google Slides, Pitch",
      description:
        "Crea presentaciones editables y acordes con tu marca a partir de instrucciones o diapositivas existentes, que un agente puede crear, editar y perfeccionar.",
    },
    analytics: {
      replaces: "Alternativa de código abierto a Amplitude y FullStory",
      description:
        "Conecta tus datos para que un agente responda preguntas en lenguaje natural y convierta los resultados en gráficos y paneles.",
    },
    mail: {
      replaces: "Reemplaza o aumenta Superhuman, Gmail",
      description:
        "Una bandeja de entrada pensada para el teclado, donde un agente prioriza el correo, redacta respuestas, resume hilos y hace seguimiento.",
    },
    forms: {
      replaces: "Reemplaza o aumenta Typeform, Google Forms",
      description:
        "Creador de formularios nativo del agente. Genere formularios a partir de un mensaje, edite campos de forma visual o conversacional y envíe envíos a Slack, Discord, Google Sheets o webhooks.",
    },
    assets: {
      replaces:
        "Reemplaza o aumenta DAMs, bibliotecas de activos de marca y generadores de medios AI",
      description:
        "Ofrece a los agentes una biblioteca compartida de guías de marca, imágenes y vídeos para crear y elegir contenido visual acorde en todas las aplicaciones.",
    },
    calendar: {
      replaces: "Reemplaza o aumenta Google Calendar, Calendly",
      description:
        "Reúne tus calendarios de Google para que un agente encuentre horarios, programe o reprograme eventos y gestione reservas.",
    },
    dispatch: {
      replaces: "Control de misión para sus aplicaciones nativas de agente",
      description:
        "Mensajería y gestión centralizadas para cada agente de su pila. Habla con tus agentes desde Slack, Telegram o la web; enrutar trabajos, retener memoria, aprobar acciones y delegar entre aplicaciones a través de A2A.",
    },
    chat: {
      replaces: "Una aplicación mínima estilo ChatGPT para tu propio agente",
      description:
        "Chat: la primera plataforma de aplicación con subprocesos duraderos, una barra lateral estándar, acciones, autenticación, sincronización en vivo y una ruta limpia para agregar pantallas o conectar su propio backend de agente.",
    },
  },
  templateLanding: {
    faq: {
      eyebrow: "Preguntas frecuentes",
      title: "Respuestas a preguntas frecuentes",
    },
    analytics: {
      faq: {
        question1: "¿Qué es Agent-Native Analytics?",
        answer1:
          "Agent-Native Analytics es una herramienta de analítica con IA gratuita y de código abierto. Hazle preguntas a un agente de IA sobre los datos conectados, inspecciona las consultas y crea paneles reutilizables. También incluye repetición de sesiones, seguimiento de errores y monitorización del tiempo de actividad.",
        question2: "¿Necesito saber SQL para usar Analytics?",
        answer2:
          "Puedes hacer preguntas en lenguaje natural y dejar que tu agente de IA escriba las consultas. Para BigQuery, también puedes crear gráficos seleccionando tablas, métricas y filtros en el Explorador. El SQL sigue disponible para inspeccionarlo, y puede que alguien familiarizado con tus datos deba ayudar a conectar fuentes y definir métricas.",
        question3: "¿Qué fuentes de datos puedo conectar?",
        answer3:
          "Las fuentes admitidas incluyen BigQuery, Google Analytics 4, Amplitude, Mixpanel, PostHog, HubSpot y Stripe. Cada fuente necesita las credenciales adecuadas o una conexión de workspace compartida concedida a Analytics. Las respuestas disponibles dependen de los datos y permisos que conectes.",
        question4: "¿Puedo usar nuestras propias definiciones de métricas?",
        answer4:
          "Sí. Usa el diccionario de datos para documentar definiciones, nombres de tablas y columnas, ejemplos de consulta y excepciones, como excluir cuentas internas. Tu agente de IA puede usar esas definiciones al escribir consultas. Revisa el SQL y los resultados al verificar una métrica de negocio.",
        question5: "¿Puedo compartir paneles y programar informes?",
        answer5:
          "Sí. Comparte paneles con tu equipo o tu organización con acceso de lector, editor o administrador. También puedes programar informes por correo con los resultados actuales del panel, o configurar alertas para las condiciones que quieras vigilar.",
      },
      heroEyebrow: "Analytics",
      heroTitle:
        "Haz una pregunta. Obtenga el gráfico, la consulta y el contexto.",
      heroDescription:
        "Reúna datos de almacén, productos e ingresos. El agente verifica sus definiciones de métricas, escribe el SQL y convierte la respuesta en un panel reutilizable.",
      heroCta: "Explora tus datos",
      useCasesHeading: "Siga la señal desde la métrica hasta la sesión",
      useCasesBody:
        "Mantenga el razonamiento al lado de cada resultado, luego lleve un gráfico a un tablero o a una investigación de sesión.",
      useCase1Title: "Explicar un cambio en la activación.",
      useCase1Body:
        "Compare cohortes y canales en una conversación. El agente utiliza sus definiciones de métricas documentadas, escribe la consulta y muestra la evidencia detrás del cambio.",
      useCase2Title: "Cree una revisión de ingresos en vida",
      useCase2Body:
        "Pídale al agente que combine métricas de facturación, CRM o almacén en un panel. Los filtros y paneles persisten para su próxima revisión.",
      useCase3Title: "Traza una métrica hasta una sesión real",
      useCase3Body:
        "Pasar de un pico o error a la sesión detrás de él. Inspeccione la actividad de la consola y la red y luego comparta el contexto de diagnóstico temporal con el agente.",
      keyFeaturesEyebrow: "Funciones clave",
      keyFeaturesHeading:
        "Todo lo que necesitas para consultar, visualizar y explorar",
      feature1Title: "Preguntar a través de datos conectados",
      feature1Body:
        "Haga una pregunta sobre el almacén, el producto y las fuentes de ingresos. El agente convierte la respuesta en un gráfico y admite desgloses de seguimiento.",
      feature2Title: "Paneles que el agente puede editar",
      feature2Body:
        "Haga que el agente agregue o remodele paneles, filtros y averías. Los cambios permanecen en un panel reutilizable que su equipo puede compartir.",
      feature3Title: "SQL visible y contexto métrico",
      feature3Body:
        "Inspeccione la consulta detrás de un resultado y la definición de métrica utilizada para escribirlo. Refine el SQL cuando necesite más control.",
      feature4Title: "Un espacio de trabajo para fuentes de datos",
      feature4Body:
        "Conecte BigQuery, GA4, análisis de productos, HubSpot y Stripe, luego explore sus datos permitidos desde la misma aplicación.",
      feature5Title: "Definiciones que sigue el agente",
      feature5Body:
        "Documente reglas métricas, uniones, ejemplos y errores conocidos. Analytics brinda ese contexto al agente cuando escribe consultas.",
      feature6Title: "Repetición de sesión con diagnóstico",
      feature6Body:
        "Salte de un error a una grabación con eventos de red y de consola a la vista. Comparta un enlace de diagnóstico temporal para una investigación asistida por un agente.",
      finalCtaHeading: "Empieza con una pregunta sobre tus datos",
      finalCtaBody:
        "Conecta una fuente y pídele a tu agente de IA el primer gráfico.",
      finalCtaButton: "Explora tus datos",
      s001: "Analytics captura de pantalla de la plantilla",
      s002: "Conectores de datos",
      s003: "Tipos de gráficos",
      s004: "Explorador de consultas",
      s005: "lenguaje natural",
      s006: "Todas las plantillas",
      s007Primary: "La alternativa de código abierto a",
      s007Secondary: "Amplitude y FullStory",
      s008: "Conecte cualquier fuente de datos, solicite cualquier gráfico, cree paneles reutilizables: el agente AI escribe el SQL.",
      s009: "Probar",
      s010: "que puedes hacer",
      s011: "Todo lo que necesita para reemplazar su pila de análisis.",
      s012: "Consultas en lenguaje natural",
      s013: "Pregunte en inglés sencillo. El agente escribe el SQL y construye el gráfico.",
      s014: "Paneles reutilizables",
      s015: "Paneles persistentes con controles de fecha, subvistas y paneles redimensionables.",
      s016: "Acceso directo a BigQuery con historial, recuento de filas y URL para compartir.",
      s017: "Superación personal",
      s018: "El agente modifica la propia aplicación. ¿Necesita un nuevo tipo de gráfico? Sólo pregunta.",
      s019: "Conecta todo",
      s020: "Múltiples conectores integrados para servicios populares. El agente escribe otros nuevos a pedido.",
      s021: "CRM e ingresos",
      s022: "Ingeniería",
      s023: "GitHub, Jira, Sentry — PRs, tickets, sprints y seguimiento de errores.",
      s024: "Infraestructura",
      s025: "comunicación",
      s026: "Content y SEO",
      s027: "Comunidad",
      s028: "Diccionario de datos vivos",
      s029: "Definiciones de métricas con plantillas de consulta, patrones de unión, errores conocidos y frecuencia de actualización. Sincronizado desde Notion con validación impulsada por la comunidad.",
      s030: "Plantillas de consulta y resultados de ejemplo para cada métrica",
      s031: "Puntuación y validación de confianza con aprobaciones de revisores",
      s032: "Descubrimiento y sugerencias de métricas impulsadas por AI",
      s033: "Retraso de datos, dependencias y rangos de fechas válidos documentados",
      s034: "Usuarios activos semanales",
      s035: "Diariamente",
      s036: "~2 horas",
      s037: "Excluye correos electrónicos internos de @empresa",
      s038: "Validado ✓",
      s039: "como se compara",
      s040: "Panel de control UI",
      s041: "Si, rígido",
      s042: "No",
      s043: "Sí, totalmente personalizable",
      s044: "Limitado",
      s045: "Si, efímero",
      s046: "Sí, gráficos persistentes",
      s047: "Incorporado SDKs",
      s048: "Carga manual",
      s049: "Múltiples fuentes + personalizado",
      s050: "Diccionario de datos",
      s051: "Básico",
      s052: "Métricas completas con contexto",
      s053: "Personalización",
      s054: "Sólo configuración",
      s055: "Sólo aviso",
      s056: "Código fuente completo",
      s057: "Precios",
      s058: "Por asiento, por evento",
      s059: "Suscripción",
      s060: "Gratis y de código abierto",
      s061: "Comience en minutos",
      s062: "Empiece con la plantilla, conecte sus datos y comience a crear paneles.",
      s063: "Lea los documentos",
      s064: "Ver todas las plantillas",
    },
    calendar: {
      faq: {
        question1: "¿Qué es Agent-Native Calendar?",
        answer1:
          "La plantilla Agent-Native Calendar es gratuita y de código abierto. Es un asistente de programación con IA que se conecta a Google Calendar. Usa un agente de IA para gestionar eventos y encontrar horarios, o comparte enlaces de reserva para que otros puedan programar contigo.",
        question2: "¿Qué calendarios puedo conectar?",
        answer2:
          "Conecta varias cuentas de Google para ver sus eventos juntos. Los eventos nuevos y actualizados se escriben en el calendario principal de la cuenta seleccionada. También puedes mostrar feeds ICS o webcal de solo lectura; no son integraciones bidireccionales con Outlook ni Apple Calendar. Los calendarios de Google compartidos son de solo visualización.",
        question3: "¿Qué puede hacer el agente de IA con mi calendario?",
        answer3:
          "Tu agente de IA puede consultar tu agenda, encontrar horarios disponibles y crear o reprogramar eventos. Cuando le pides que encuentre un horario, comprueba tus reglas de disponibilidad y los eventos existentes, además de la información de libre/ocupado de los asistentes indicados cuando es accesible. Tú eliges el horario sugerido antes de que se reserve la reunión.",
        question4:
          "¿Necesitan cuenta las personas para reservar una reunión conmigo?",
        answer4:
          "No. Cualquiera con tu enlace de reserva público puede elegir un horario disponible y responder tus preguntas de reserva sin iniciar sesión. Tras reservar, recibe un enlace privado para reprogramar o cancelar la reunión.",
        question5:
          "¿Puede un enlace de reserva comprobar la disponibilidad de varios anfitriones?",
        answer5:
          "Sí. Añade coanfitriones obligatorios y Calendar comprobará su información de libre/ocupado antes de ofrecer un horario. Para respetar también el horario laboral configurado de cada coanfitrión, tú y ese coanfitrión debéis añadir vuestros calendarios mutuamente como superposiciones. Sin ese uso compartido mutuo, Calendar solo comprueba su información de libre/ocupado.",
      },
      s001: "Calendar captura de pantalla de la plantilla",
      heroEyebrow: "Calendar",
      heroTitle:
        "Encuentre tiempo, reserve reuniones y adapte su día con un agente",
      heroDescription:
        "Calendar reúne sus calendarios de Google y las reglas de disponibilidad para que el agente pueda encontrar vacantes compartidas, preparar reservas y ayudar a actualizar eventos.",
      heroCta: "Empieza a programar",
      useCasesHeading:
        "Deje que el agente se encargue de los detalles de la programación",
      useCasesBody:
        "Verifique la disponibilidad real en todos los calendarios y luego revise una propuesta clara antes de crear o mover una reunión.",
      useCase1Title: "Convierta un enlace de reserva en una reunión preparada",
      useCase1Body:
        "Ofrezca únicamente horarios que respeten el horario laboral, los avisos y las zonas de amortiguamiento. Recopile los detalles que necesita y luego agregue el enlace del video cuando el huésped reserve.",
      useCase2Title: "Encuentra un espacio que todos puedan hacer",
      useCase2Body:
        "Pídale al agente que compare el tiempo de disponibilidad y ocupación de los asistentes y las superposiciones del calendario. Devuelve la apertura compartida y los calendarios que revisó.",
      useCase3Title: "Reprogramar sin perder el hilo",
      useCase3Body:
        "Solicite una hora más tarde y permita que el agente revise a los invitados, conserve los detalles de la reunión y prepare la invitación actualizada para su revisión.",
      keyFeaturesEyebrow: "Funciones clave",
      keyFeaturesHeading:
        "Todo lo que necesitas para programar, reservar y reprogramar",
      feature1Title: "Programación en lenguaje natural",
      feature1Body:
        "Pídale al agente que verifique la disponibilidad, proponga un horario y cree o mueva un evento con sus invitados y detalles de la reunión.",
      feature2Title: "Disponibilidad entre cuentas",
      feature2Body:
        "Vea calendarios de Google conectados juntos e incluya feeds de solo lectura como contexto de programación.",
      feature3Title: "Páginas de reserva con admisión",
      feature3Body:
        "Cree enlaces para diferentes tipos de reuniones, establezca la duración y las preguntas de reserva, y permita que los invitados elijan un espacio disponible.",
      feature4Title: "Reglas que dan forma a cada tragamonedas",
      feature4Body:
        "Establezca horarios de trabajo, zonas de influencia, avisos, zonas horarias y horizontes de reserva para que los horarios públicos y sugeridos se ajusten a su agenda.",
      feature5Title: "Comprobaciones reales de múltiples hosts",
      feature5Body:
        "Agregue los coanfitriones necesarios y verifique su disponibilidad de disponibilidad antes de ofrecer una hora. Calendar también respeta las superposiciones de horas de trabajo compartidas cuando se configura.",
      feature6Title: "Seguimiento de reuniones gestionadas por agentes",
      feature6Body:
        "Mantenga adjuntos los detalles de Google Meet o Zoom mientras el agente prepara los cambios del evento y las invitaciones actualizadas.",
      finalCtaHeading: "Añade tu próxima reunión al calendario",
      finalCtaBody:
        "Encuentra un horario con tu agente de IA o envía un enlace de reserva.",
      finalCtaButton: "Empieza a programar",
      s002: "Calendar vistas",
      s003: "Acciones del agente",
      s004: "Tipos de enlaces de reserva",
      s005: "Todas las plantillas",
      s006Primary: "La alternativa de código abierto",
      s006Secondary: "Google Calendar y Calendly",
      s007: "Sincronización de cuentas múltiples Google Calendar, disponibilidad configurable y enlaces de reserva personalizables estilo Calendly, con un agente AI que programa en su nombre.",
      s008: "Probar",
      s009: "Iniciar sesión solo utiliza la identidad básica Google, pero conectar la sincronización Calendar solicita acceso al calendario. Es posible que algunos administradores de Workspace requieran aprobación para la demostración alojada. Ejecútelo localmente para utilizar su propio cliente Google OAuth.",
      s010: "que puedes hacer",
      s011: "Todo lo que necesitas para reemplazar tu calendario y programación.",
      s012: "Múltiples vistas Calendar",
      s013: "Vistas de mes, semana y día con gestión de eventos de arrastrar y soltar.",
      s014: "Programación de lenguaje natural",
      s015: "Dígale al agente que busque un espacio, cree un evento o reprograme; él se encarga del resto.",
      s016: "Enlaces de reserva personalizables",
      s017: "Cree múltiples páginas de reserva estilo Calendly con diferentes duraciones y disponibilidad. Los visitantes eligen un espacio que funcione.",
      s018: "Superación personal",
      s019: "El agente modifica la propia aplicación. ¿Necesita una nueva vista o flujo de reservas? Sólo pregunta.",
      s020: "Conecte varias cuentas Google a través de OAuth 2.0. Extraiga eventos de todos sus calendarios y cree eventos que se sincronicen con Google.",
      s021: "Cuenta múltiple OAuth 2.0 con actualización automática de token",
      s022: "Sincronización basada en extracción: no se necesitan webhooks",
      s023: "Crear, actualizar y eliminar eventos en Google",
      s024: "Cree enlaces de reserva personalizables donde cualquiera pueda reservar tiempo con usted. Ajustes de disponibilidad configurables por tipo de reserva.",
      s025: "Selector de fecha + selección de franja horaria",
      s026: "Respeta tu disponibilidad y los eventos existentes.",
      s027: "Captura de información del visitante + confirmación.",
      s028: "Programación impulsada por agentes",
      s029: "El agente ejecuta scripts para sincronizar calendarios, crear eventos, verificar disponibilidad y administrar reservas. Todo a través del lenguaje natural.",
      s030: '"Sincronizar mi Google Calendar para este mes"',
      s031: '"Busque un espacio de 30 minutos el próximo martes para una reunión de equipo"',
      s032: '"Crea un stand-up recurrente a las 9 a. m. todos los días de la semana"',
      s033: '"Muéstrame mi disponibilidad para la próxima semana"',
      s034: "como se compara",
      s035: "Interfaz de calendario",
      s036: "Completo, rígido",
      s037: "mínimo",
      s038: "Completo, totalmente personalizable",
      s039: "AI programación",
      s040: "Lenguaje natural, control total",
      s041: "Página de reserva",
      s042: "Espacios para citas",
      s043: "Sí, marca limitada",
      s044: "Dominio propio totalmente personalizable",
      s045: "Personalización",
      s046: "Sólo ajustes",
      s047: "Solo marca",
      s048: "Código fuente completo",
      s049: "Precios",
      s050: "Libre / Espacio de trabajo",
      s051: "$10+ al mes por usuario",
      s052: "Gratis y de código abierto",
      s053: "Comience en minutos",
      s054: "Empiece con la plantilla, conecte Google Calendar y comience a programar con AI.",
      s055: "Lea los documentos",
      s056: "Ver todas las plantillas",
      s057: "Nota de la demo alojada",
      s058: "Sincronización bidireccional",
    },
    assets: {
      faq: {
        question1: "¿Qué es Agent-Native Assets?",
        answer1:
          "Agent-Native Assets es una biblioteca de activos de marca gratuita y de código abierto con generación de imágenes y vídeo por IA. Organiza el contenido multimedia existente, aporta referencias de marca y trabaja con un agente de IA para generar, editar y reutilizar activos en distintos proyectos.",
        question2: "¿Cómo usa Assets mis directrices de marca?",
        answer2:
          "Añade tu logotipo, imágenes de referencia, colores y notas de estilo a un kit de marca. Las plantillas reutilizables aportan instrucciones para tipos de contenido concretos. Tu agente de IA usa ese contexto para guiar la generación, y puedes revisar y perfeccionar los resultados antes de guardarlos.",
        question3: "¿Puedo subir y organizar imágenes y vídeos existentes?",
        answer3:
          "Sí. Sube contenido multimedia existente o importa un activo desde una URL, y organízalo en bibliotecas y carpetas junto con el trabajo generado. Puedes explorar y buscar en la biblioteca, reutilizar activos como referencias o exportarlos para otro proyecto.",
        question4: "¿Puede mi agente de IA usar Assets desde otra app?",
        answer4:
          "Sí. Conecta un agente compatible mediante la integración MCP de Assets para buscar, generar y seleccionar contenido multimedia desde el chat. Las apps Agent-Native también pueden solicitar activos o integrar un selector. La experiencia disponible depende de la app anfitriona y de su conexión con Assets.",
        question5:
          "¿Puede Assets usar mi logotipo real en las imágenes generadas?",
        answer5:
          "Sí. Define un logotipo canónico en tu kit de marca y activa la composición del logotipo para la generación. Assets coloca el logotipo original sobre la imagen después de generarla, de modo que el modelo de imagen no lo vuelve a dibujar. Revisa su colocación y la imagen circundante antes de usarla.",
      },
      s001: "Assets captura de pantalla de la plantilla",
      imageCredits: "Créditos de imágenes",
      heroEyebrow: "Assets",
      heroTitle: "Genera imágenes de marca en una conversación",
      heroDescription:
        "Describe lo que necesitas, dale a tu agente un kit de marca o una referencia y compara las variaciones generadas junto con la conversación.",
      heroCta: "Genera una imagen",
      useCasesHeading: "¿Qué puedes hacer con Assets?",
      useCasesBody:
        "Crea imágenes de campaña, adapta visuales para nuevos proyectos, o dale a tu equipo y a tus agentes de IA una biblioteca de marca compartida.",
      useCase1Title: "Crear visuales de campaña",
      useCase1Body:
        "Pide a tu agente de IA imágenes para el blog, gráficos para redes sociales o visuales de lanzamiento usando tus referencias de marca. Compara las opciones y perfecciona la que elijas.",
      useCase2Title: "Adaptar imágenes para nuevos proyectos",
      useCase2Body:
        "Dale a tu agente de IA una imagen existente y describe los cambios que necesitas, como un fondo distinto o espacio para un titular.",
      useCase3Title: "Compartir recursos de marca en todo tu trabajo",
      useCase3Body:
        "Mantén juntos los logotipos, las imágenes de producto y las referencias de marca para que tus compañeros y los agentes de IA conectados encuentren contenido multimedia para presentaciones, sitios web y otros proyectos.",
      keyFeaturesEyebrow: "Funciones clave",
      keyFeaturesHeading:
        "Todo lo que necesitas para generar, perfeccionar y reutilizar",
      feature1Title: "Bibliotecas de activos de marca",
      feature1Body:
        "Organiza el contenido multimedia subido y generado en bibliotecas y carpetas. Añade logotipos, imágenes de referencia y notas de estilo para que los use tu agente de IA.",
      feature2Title: "Generación de imágenes y vídeo con IA",
      feature2Body:
        "Describe el contenido multimedia que necesitas y elige tus referencias de marca. Genera opciones de imágenes o vídeos cortos, y revisa los resultados antes de guardarlos.",
      feature3Title: "Edición de imágenes",
      feature3Body:
        "Pide a tu agente de IA que edite o modifique el estilo de una imagen. Usa el activo existente como referencia y perfecciónalo con tus comentarios.",
      feature4Title: "Plantillas reutilizables",
      feature4Body:
        "Guarda instrucciones de generación para trabajos recurrentes, como portadas de blog o gráficos para redes sociales. Asocia plantillas a un kit de marca para reutilizar sus referencias.",
      feature5Title: "Colocación del logotipo original",
      feature5Body:
        "Define el logotipo de tu kit de marca y añádelo a las imágenes generadas. La composición del logotipo coloca el archivo original en lugar de generar una versión nueva.",
      feature6Title: "Acceso del agente",
      feature6Body:
        "Conecta tu agente de IA para buscar en la biblioteca, generar contenido multimedia y elegir activos desde el chat. Las apps compatibles también pueden integrar un selector de activos.",
      finalCtaHeading: "Crea tu próximo recurso de marca",
      finalCtaBody:
        "Elige tus referencias y dile a tu agente de IA lo que necesitas.",
      finalCtaButton: "Genera una imagen",
    },
    chat: {
      faq: {
        question1: "¿Qué es Agent-Native Chat?",
        answer1:
          "Agent-Native Chat es una app de chat con IA gratuita y de código abierto para desarrolladores. Incluye hilos guardados, una interfaz de chat con agente, autenticación, acciones compartidas y sincronización en vivo. Tú añades los datos y el comportamiento específicos de tu dominio para tu aplicación.",
        question2: "¿Chat es un asistente de IA terminado?",
        answer2:
          "Chat ofrece una interfaz de conversación funcional y el framework que hay detrás. Incluye una acción de ejemplo, pero los flujos de trabajo de negocio y las integraciones con proveedores son cosa tuya: impleméntalos y configúralos.",
        question3: "¿Puedo añadir pantallas más allá de la interfaz de chat?",
        answer3:
          "Sí. Añade rutas y componentes para listas, colas, editores o cualquier otra vista que necesite tu flujo de trabajo. Conéctalas a las mismas acciones y datos de la aplicación que usa el agente.",
        question4: "¿Chat incluye conexiones con mis herramientas de negocio?",
        answer4:
          "La plantilla mínima no incluye integraciones de proveedores específicas de un dominio. Añade las conexiones y reglas de acceso que necesite tu app. Si ya existe una app de Agent-Native que se ajusta a tu flujo de trabajo, su plantilla puede ser un punto de partida más adecuado.",
        question5: "¿Puedo personalizar y desplegar mi propia versión?",
        answer5:
          "Sí. Crea una copia con la CLI, añade tus acciones, datos e interfaz, y despliega tu aplicación. Configura la autenticación y el acceso a proveedores para tu entorno, y prueba los flujos de trabajo que añadas antes de compartirlos con tus usuarios.",
      },
      s001: "Captura de pantalla de la app Chat",
      heroEyebrow: "Chat",
      heroTitle: "Crea tu propia app de chat con IA",
      heroDescription:
        "Un iniciador de chat gratuito y de código abierto con hilos duraderos, autenticación, acciones compartidas y un agente que puede ampliar con sus propias herramientas y pantallas.",
      heroCta: "Crea tu chat",
      heroSecondaryCta: "Abrir Chat",
      useCasesHeading: "Convierta las conversaciones en asistentes de trabajo",
      useCasesBody:
        "Agregue las acciones, datos y pantallas que le permitan a su agente responder preguntas y hacer avanzar el trabajo.",
      useCase1Title: "Responda preguntas con el contexto de su equipo",
      useCase1Body:
        "Conecte las fuentes que su aplicación necesita a través de acciones y luego permita que el agente reúna notas, archivos y detalles del proyecto en una sola respuesta.",
      useCase2Title: "Dale a tu agente herramientas para actuar",
      useCase2Body:
        "Cree un prototipo de un flujo de trabajo en el chat, llame a las acciones que defina y refine cómo el agente maneja cada paso.",
      useCase3Title: "Hacer que los resultados sean utilizables",
      useCase3Body:
        "El agente abierto trabaja en una cola, tabla o editor para que las personas puedan inspeccionar y continuar a partir de los mismos datos compartidos.",
      keyFeaturesEyebrow: "Funciones clave",
      keyFeaturesHeading: "Un punto de partida para tu agente y su interfaz",
      feature1Title: "Conversaciones duraderas",
      feature1Body:
        "Cree, vuelva a abrir, cambie el nombre, fije y archive hilos desde la barra lateral del historial incluida.",
      feature2Title: "Chat de agente de página completa",
      feature2Body:
        "Comience con la superficie del chat y el tiempo de ejecución, listos para sus propias instrucciones, herramientas y flujos de trabajo.",
      feature3Title: "Conecta tus propios servicios",
      feature3Body:
        "Agregue acciones de proveedores y flujos de conexión para herramientas como Granola, Linear, Drive o Notion; el iniciador deja esas integraciones a su aplicación.",
      feature4Title: "Acciones compartidas",
      feature4Body:
        "Mantenga las herramientas del agente y las operaciones de la interfaz en la misma superficie de acción.",
      feature5Title: "Estado del espacio de trabajo en vivo",
      feature5Body:
        "Mantenga la navegación actual y el trabajo seleccionado sincronizados para el usuario y el agente.",
      feature6Title: "Pantallas personalizadas",
      feature6Body:
        "Agregue vistas enfocadas cuando una conversación necesite una cola, un editor u otra interfaz de dominio.",
      finalCtaHeading: "Construye tu primer flujo de trabajo de agente",
      finalCtaBody:
        "Crea tu copia y añade la primera acción que necesiten tus usuarios.",
      finalCtaButton: "Crea tu chat",
    },
    clips: {
      s001: "Clips captura de pantalla de la plantilla",
      heroEyebrow: "Clips",
      heroTitle:
        "Grabaciones de pantalla que tu agente de IA puede ver y escuchar",
      heroDescription:
        "Clips es un grabador de pantalla gratuito y de código abierto para compartir errores, comentarios y tutoriales con agentes de IA.",
      heroCta: "Grabar un clip",
      useCasesHeading: "¿Qué puedes hacer con Clips?",
      useCasesBody:
        "Empieza con un clip que hayas grabado o que alguien te haya compartido. Dale a tu agente de IA el contexto y dile lo que necesitas.",
      useCase1Title: "Actuar sobre comentarios grabados",
      useCase1Body:
        "Dale a tu agente de IA comentarios grabados para convertirlos en un plan o ayudar a implementar los cambios solicitados.",
      useCase2Title: "Investigar un error reportado",
      useCase2Body:
        "Comparte una grabación de un error con tu agente de IA para que investigue qué salió mal y defina los siguientes pasos.",
      useCase3Title: "Crear a partir de un brief grabado",
      useCase3Body:
        "Usa un brief grabado para guiar a tu agente de IA en la creación de una presentación, un diseño, contenido o un cambio en una app.",
      keyFeaturesEyebrow: "Funciones clave",
      keyFeaturesHeading:
        "Todo lo que necesitas para grabar, transcribir y compartir",
      feature1Title: "Grabaciones legibles por agentes",
      feature1Body:
        "Comparte la transcripción y las imágenes con marca de tiempo de un clip con tu agente de IA mediante un único enlace legible por agentes.",
      feature2Title: "Transcripciones automáticas",
      feature2Body:
        "Obtén transcripciones de grabaciones, reuniones y dictados. Haz clic en cualquier línea de la transcripción para saltar a ese momento.",
      feature3Title: "Registros de depuración del navegador",
      feature3Body:
        "Captura errores de consola y solicitudes fallidas junto con tu grabación con la extensión de Chrome de Clips.",
      feature4Title: "Agente de IA integrado",
      feature4Body:
        "Pregúntale al agente de IA integrado sobre un clip o sobre toda tu biblioteca, y deja que edite las transcripciones en el chat.",
      feature5Title: "Biblioteca de grabaciones con búsqueda",
      feature5Body:
        "Encuentra clips buscando en sus transcripciones. Organiza tus grabaciones con carpetas, etiquetas y espacios de equipo.",
      feature6Title: "Dictado con pulsar para hablar",
      feature6Body:
        "Mantén pulsada la tecla Fn en la app de escritorio para dictar en otras aplicaciones. Repasa las transcripciones y el texto depurado en tu historial.",
      teammatesLine:
        "Tus compañeros pueden ver la misma grabación en el reproductor.",
      teammatesLinkLabel: "Leer la guía para compartir con agentes",
      finalCtaHeading: "Pon tu próximo clip a trabajar",
      finalCtaBody:
        "Graba una explicación o lleva un clip compartido a tu agente de IA.",
      finalCtaButton: "Grabar un clip",
      s002: "Registro de pantalla",
      s003: "Registros de depuración del navegador",
      s004: "Dictar",
      s005: "Puede ver + oír",
      s006: "Todas las plantillas",
      s007Primary: "Grabaciones de pantalla que tu",
      s007Secondary: "AI puede ver y oír.",
      s008: "Captura registros de depuración del navegador, obtén transcripciones y usa el dictado integrado. 100 % gratis, de código abierto y personalizable.",
      s063: "Obtén una recomendación personalizada",
      s064: "Pega este mensaje en Claude, ChatGPT o Cursor para ver cómo Clips podría influir en tu flujo de trabajo.",
      s009: "Pruébalo",
      s010: "que puedes hacer",
      s011: "Grabe, transcriba y depure: una aplicación, una biblioteca, sin la pila de suscripción.",
      s012: "Grabación de pantalla con un clic",
      s013: "Transcripciones automáticas",
      s014: "Cada grabación de pantalla, reunión y dictado obtiene una transcripción completa. Los agentes pueden usarlo como capa de audio y los espectadores pueden hacer clic en cualquier línea para saltar a ese momento.",
      s015: "Dictado pulsar para hablar",
      s016: "Biblioteca Video con capacidad de búsqueda",
      s017: "Grabaciones de pantalla, transcripciones de reuniones y dictados, todos indexados juntos. Busque en toda su biblioteca por lo que se dijo, no solo por el título.",
      s018: "Búsqueda de texto completo en cada transcripción",
      s019: "Carpetas, etiquetas y espacios de trabajo en equipo",
      s020: "Comentarios y reacciones con marca de tiempo",
      s021: "Página de jugador de marca",
      s022: "Autohospeda al jugador. Personalice la marca, el llamado a la acción y los análisis: es su código.",
      s023: "Dominio personalizado y tematización",
      s024: "Recuento de visualizaciones, tasa de visualización y abandono",
      s025: "Integrable en cualquier sitio",
      s026: "Flujos de trabajo de vídeo impulsados por agentes",
      s027: "Pregúntele al agente cualquier cosa sobre su biblioteca o pegue un enlace Clips compartido en otro agente: puede leer transcripciones, inspeccionar fotogramas con marca de tiempo, leer los errores capturados de la consola y las solicitudes fallidas detrás de un error, y redactar seguimientos escritos de sus grabaciones.",
      s028: '"Saque elementos de acción del stand-up de hoy"',
      s029: '"Encuentra el dictado donde describí el plan de lanzamiento"',
      s030: '"Redactar un correo electrónico de seguimiento de esta reunión"',
      s031: '"Lea los errores de la consola en este clip de error y proponga una solución"',
      s032: "como se compara",
      s033: "Grabación de pantalla",
      s034: "Sí",
      s035: "No",
      s036: "Captura de depuración del navegador (consola + red)",
      s037: "Calendar notas de reunión sincronizadas",
      s038: "Dictado de pulsar para hablar",
      s039: "AI resúmenes y elementos de acción",
      s040: "Limitado",
      s041: "Agente completo: capítulos, acciones, Q&A",
      s042: "El agente edita transcripciones y códigos",
      s043: "Enlaces de medios de agentes pegables",
      s044: "Solo transcripción",
      s045: "Paquete de registro + captura de pantalla",
      s046: "Sólo notas",
      s047: "Sólo texto",
      s048: "Transcripción + fotogramas con marca de tiempo",
      s049: "Propiedad de los datos",
      s050: "almacenamiento del vendedor",
      s051: "La nube del vendedor",
      s052: "Eres dueño de tus datos e incluso del propio código de la app.",
      s053: "Precios",
      s054: "$15-30 al mes por usuario",
      s055: "Niveles gratuitos + pagos",
      s056: "$18-25 al mes por usuario",
      s057: "$12-15 al mes por usuario",
      s058: "Gratis y de código abierto",
      s059: "Empieza ahora",
      s060: "Elige qué quieres capturar y, después, empieza a grabar en Clips.",
      s062: "Ver todas las plantillas",
      faq: {
        question1: "¿Qué es Agent-Native Clips?",
        answer1:
          "Agent-Native Clips es un grabador de pantalla gratuito y de código abierto para compartir errores, comentarios y tutoriales con agentes de IA. Le da a tu agente de IA una transcripción e imágenes con marca de tiempo de una grabación, mientras que las personas pueden ver el mismo clip.",
        question2: "¿Puedo compartir grabaciones con Claude, ChatGPT o Cursor?",
        answer2:
          "Clips ofrece un enlace legible por agentes con una transcripción e imágenes con marca de tiempo. Tu agente debe poder abrir el contenido enlazado y leer imágenes para usar ambos. Algunos modos de chat pueden leer la transcripción, pero necesitan que subas una imagen por separado.",
        question3: "¿Necesito la extensión de Chrome para grabar mi pantalla?",
        answer3:
          "No. Puedes grabar en la app web de Clips. Usa la extensión de Chrome cuando también quieras los mensajes de consola y los diagnósticos de red de la pestaña que estás mostrando.",
        question4: "¿Pueden los agentes de IA ver mis grabaciones de pantalla?",
        answer4:
          "Con Clips, los agentes de IA compatibles pueden entender tu grabación a través de una transcripción e imágenes con marca de tiempo. Usan el texto y las imágenes en lugar de reproducir el video, así que puedes hacer preguntas sobre lo que ocurrió o darle a tu agente de IA una tarea basada en la grabación.",
        question5: "¿Quién puede acceder a una grabación compartida?",
        answer5:
          "Las grabaciones usan enlaces públicos de forma predeterminada, salvo que tu organización cambie esa configuración. Cualquiera con el enlace puede acceder a ellas. Hay opciones de acceso privado y de organización disponibles, y los clips privados se pueden compartir con agentes mediante enlaces temporales sin hacer pública la grabación.",
      },
      quickStart: {
        recordingMode: "Modo de grabación",
        modeScreenCamera: "Pantalla + cámara",
        modeScreenOnly: "Solo pantalla",
        modeCameraOnly: "Solo cámara",
        captureSource: "Fuente de captura",
        surfaceWindow: "Ventana",
        surfaceBrowser: "Pestaña del navegador",
        surfaceScreen: "Pantalla",
        audioSource: "Fuente de audio",
        defaultMicrophone: "Micrófono predeterminado",
        startRecording: "Iniciar grabación",
        uploadVideo: "Subir vídeo",
        importLoom: "Importar desde Loom",
      },
    },
    content: {
      faq: {
        question1: "¿Qué es Agent-Native Content?",
        answer1:
          "Agent-Native Content es un espacio de trabajo gratuito y de código abierto para documentos, tareas y bases de datos. Combina un editor de documentos con IA, tablas estructuradas y páginas compartidas que las personas y los agentes de IA conectados pueden leer y actualizar juntos.",
        question2: "¿Puedo usar mi propio agente de IA con Content?",
        answer2:
          "Sí. Content ofrece una conexión MCP para herramientas compatibles como Claude Code, Codex y Cursor. Después de conectarte y autorizar el acceso, tu agente puede trabajar con los documentos y las bases de datos disponibles para él. También puedes usar el agente integrado de Content.",
        question3:
          "¿Puedo pedirle a la IA que revise mi texto sin reescribirlo?",
        answer3:
          "Sí. Pide a tu agente de IA que deje comentarios en un documento o un pasaje. Puedes leer los comentarios y hacer los cambios tú mismo, o pedirle al agente que edite el texto. Pedir comentarios no implica entregarle la redacción.",
        question4:
          "¿Puede Content hacer seguimiento de tareas y recopilar solicitudes del equipo?",
        answer4:
          "Sí. Crea una base de datos con campos como responsable, estado, fecha de entrega y próximo paso. Añade descripciones que expliquen qué debe contener cada campo. Esas descripciones guían a tu agente de IA al crear o actualizar entradas, incluso para pedir la información que falte.",
        question5:
          "¿Puedo controlar quién edita mi trabajo y restaurar una versión anterior?",
        answer5:
          "Sí. Los documentos nuevos son privados de forma predeterminada. Compártelos con acceso de lector, editor o administrador, y usa el historial de versiones de la página para restaurar una instantánea anterior. Restaurar una instantánea reemplaza el contenido actual de la página.",
      },
      s001: "Content captura de pantalla de la plantilla",
      heroEyebrow: "Content",
      heroTitle: "Crea y organiza tu trabajo con tu agente de IA",
      heroDescription:
        "Content es un espacio de trabajo gratuito y de código abierto para documentos, listas de tareas y bases de datos que puedes leer y actualizar junto con tus agentes de IA.",
      heroCta: "Organiza tu trabajo",
      useCasesHeading: "¿Qué puedes hacer con Content?",
      useCasesBody:
        "Trabaja en un borrador, haz seguimiento de lo que falta por hacer o recopila los detalles de una nueva solicitud.",
      useCase1Title: "Escribe y revisa contenido",
      useCase1Body:
        "Pide a tu agente de IA que redacte una página, revise un pasaje o deje comentarios en tu texto. Elige cómo quieres que te ayude.",
      useCase2Title: "Haz seguimiento del trabajo con tus agentes",
      useCase2Body:
        "Mantén las tareas, el estado y los próximos pasos en una tabla compartida. Pide a tus agentes de IA conectados que la actualicen mientras avanzas en un proyecto.",
      useCase3Title: "Recopila solicitudes de proyectos",
      useCase3Body:
        "Crea una tabla para solicitudes de diseño u otro trabajo del equipo. Añade instrucciones a cada campo para que tu agente de IA pueda pedir los detalles que falten.",
      keyFeaturesEyebrow: "Funciones clave",
      keyFeaturesHeading:
        "Todo lo que necesitas para escribir, organizar y colaborar",
      feature1Title: "Redacción y revisión con IA",
      feature1Body:
        "Obtén un primer borrador, pide cambios en el texto seleccionado o solicita comentarios. Tu agente de IA trabaja directamente en el documento.",
      feature2Title: "Documentos y páginas anidadas",
      feature2Body:
        "Escribe páginas con encabezados, tablas, imágenes y bloques de código. Agrupa documentos de apoyo bajo un proyecto y busca por título y contenido para encontrarlos.",
      feature3Title: "Bases de datos y vistas",
      feature3Body:
        "Organiza el trabajo en tablas, tableros o calendarios. Añade campos para responsables, fechas y estado, con un documento completo detrás de cada fila.",
      feature4Title: "Instrucciones de página y de campo",
      feature4Body:
        "Describe qué debe ir en una página o en un campo de la base de datos. Dale a tus agentes de IA indicaciones sobre la información y el formato que esperas.",
      feature5Title: "Agentes de IA conectados",
      feature5Body:
        "Conecta agentes de herramientas como Claude Code, Codex o Cursor para leer y actualizar tus documentos y bases de datos junto con el agente integrado.",
      feature6Title: "Colaboración en equipo",
      feature6Body:
        "Edita páginas de forma conjunta, comenta pasajes y responde en hilos. Comparte con personas concretas o con tu organización y elige su nivel de acceso.",
      finalCtaHeading: "Lleva tu próximo proyecto a Content",
      finalCtaBody:
        "Empieza con un documento, una lista de tareas o una tabla que tu equipo ya usa.",
      finalCtaButton: "Organiza tu trabajo",
      s002: "Todas las plantillas",
      s003: "Obsidian de código abierto para MDX",
      s004: "Edite archivos Markdown/MDX locales como Obsidian, genere bloques personalizados interactivos enriquecidos y escriba con un agente AI que conozca sus documentos.",
      s005: "Probar",
      s006: "escribir",
      s007: "Editor enriquecido para Markdown/MDX local con formato, encabezados, bloques de código y medios.",
      s008: "Refinar con AI",
      s009: "Reescribe, amplía, resume o cambia el tono de cualquier selección.",
      s010: "Construir bloques MDX",
      s011: "Genere componentes interactivos y manténgalos editables en sus documentos.",
      s012: "Todo lo que necesitas",
      s013: "Un espacio de trabajo de contenido completo, como Obsidian para MDX, con colaboración al estilo Notion cuando la necesite.",
      s014: "Proyectos y Documentos",
      s015: "Organice en proyectos con documentos anidados. Navegación y búsqueda en árbol de barra lateral.",
      s016: "Consciente de la marca AI",
      s017: "El agente aprende su voz, guía de estilo y tono. Cada borrador suena como tú.",
      s018: "Sincronización bidireccional Notion. Importe páginas desde Notion, edítelas localmente y reenvíe los cambios.",
      s019: "Archivos locales Markdown/MDX",
      s020: "Edite documentos de repositorio directamente como Obsidian, obtenga una vista previa de los cambios y sincronícelos nuevamente cuando use el modo alojado.",
      s021: "Bloques MDX personalizados",
      s022: "Genere componentes locales interactivos, insértelos en MDX y edite sus accesorios desde el documento UI.",
      s023: "Automatización de guiones",
      s024: "Generación de contenido por lotes, referencias cruzadas y canales de publicación.",
      s025: "Superación personal",
      s026: "El agente modifica la propia aplicación. ¿Necesita un nuevo flujo de trabajo? Sólo pregunta.",
      s027: "Escribe aquí, publica en todas partes.",
      s028: "Conéctese a cualquier CMS sin cabeza mediante scripts. El agente maneja todo el flujo de trabajo.",
      s029: "El agente ejecuta los scripts de publicación de forma autónoma",
      s030: "Markdown, HTML, o cualquier formato que prefieras",
      s031: "Sincronización local opcional Markdown/MDX para flujos de trabajo de archivo primero",
      s032: "Borrador de contenido en el editor",
      s033: '"Publicar esto en WordPress"',
      s034: "El agente ejecuta el script de publicación",
      s035: "Content vive en tu sitio",
      s036: "como se compara",
      s037: "Interfaz del editor",
      s038: "Completo, rígido",
      s039: "Chat solamente",
      s040: "Completo, personalizable",
      s041: "Conocimiento de marca",
      s042: "Por conversación",
      s043: "Persistente, entrenado",
      s044: "Archivos locales MDX",
      s045: "Markdown en algunas herramientas",
      s046: "Copiar y pegar manualmente",
      s047: "Edición directa de archivos con bloques personalizados",
      s048: "publicación CMS",
      s049: "Paso separado",
      s050: "Flujo de trabajo integrado",
      s051: "Personalización",
      s052: "Solo complementos",
      s053: "Sólo aviso",
      s054: "Código fuente completo",
      s055: "Precios",
      s056: "Por asiento",
      s057: "Suscripción",
      s058: "Gratis y de código abierto",
      s059: "Comience en minutos",
      s060: "Traiga sus documentos MDX, genere bloques interactivos y comience a escribir con AI.",
      s061: "Lea los documentos",
      s062: "Ver todas las plantillas",
    },
    design: {
      faq: {
        question1: "¿Qué es Agent-Native Design?",
        answer1:
          "Agent-Native Design es una herramienta de diseño y prototipado con IA gratuita y de código abierto. Crea prototipos HTML interactivos con un agente de IA, aplica tu marca y perfecciona los diseños con controles visuales o por chat. Comparte el resultado para recibir feedback o expórtalo para desarrollo.",
        question2: "¿Puedo editar un diseño después de que la IA lo genere?",
        answer2:
          "Sí. Ajusta texto, espaciado y estilo con controles visuales, o pide al agente de IA que cambie el diseño. Puedes comparar distintas direcciones y seguir perfeccionando la que elijas.",
        question3: "¿Puedo usar mi propio sistema de diseño?",
        answer3:
          "Sí. Vincula un sistema de diseño para guiar colores, tipografía, estilo e instrucciones de marca. Puedes reutilizarlo en varios diseños y usarlo como contexto para las revisiones del agente de IA.",
        question4: "¿Puedo trabajar con diseños de Figma?",
        answer4:
          "Sí. Design admite flujos de importación desde Figma y una exportación SVG específica para Figma. Revisa las fuentes, los diseños y los elementos editables después de transferir un diseño, ya que la compatibilidad depende del origen y el formato de exportación.",
        question5: "¿Qué puedo exportar, y es una app terminada?",
        answer5:
          "Exporta HTML o un ZIP de los archivos de diseño, o prepara un traspaso para un agente de programación. El prototipo ofrece un punto de partida para el desarrollo; la lógica de la aplicación, las integraciones, las pruebas y el despliegue aún necesitan implementación y revisión. Las exportaciones HTML pueden usar recursos de tiempo de ejecución externos.",
      },
      s001: "Design captura de pantalla de la plantilla",
      heroEyebrow: "Design",
      heroTitle: "Diseña prototipos interactivos con tu agente de IA",
      heroDescription:
        "Design es una herramienta de diseño y prototipado con IA gratuita y de código abierto para crear páginas e interfaces de producto con tu marca, con diseños que puedes editar tú mismo.",
      heroCta: "Diseña gratis",
      useCasesHeading: "¿Qué puedes hacer con Design?",
      useCasesBody:
        "Explora una página, un flujo de producto o una interfaz nueva antes de construirla. Dale a tu agente de IA el brief y los detalles que importan.",
      useCase1Title: "Explorar ideas de landing pages",
      useCase1Body:
        "Convierte un brief de campaña o de producto en un prototipo de landing page. Revisa el mensaje, el diseño y las llamadas a la acción con tu equipo.",
      useCase2Title: "Trabajar flujos de producto",
      useCase2Body:
        "Crea el prototipo de un flujo de onboarding, registro o checkout. Recorre los pasos y perfecciona la experiencia antes de comprometerte con la implementación.",
      useCase3Title: "Diseñar dashboards y herramientas internas",
      useCase3Body:
        "Convierte requisitos de flujo de trabajo en un dashboard o una interfaz de administración. Explora cómo las personas encontrarán información y completarán sus tareas diarias.",
      keyFeaturesEyebrow: "Funciones clave",
      keyFeaturesHeading:
        "Todo lo que necesitas para diseñar, prototipar y compartir",
      feature1Title: "Prototipos interactivos",
      feature1Body:
        "Describe la página o el flujo que necesitas. Tu agente de IA crea un prototipo HTML con interacciones que puedes probar en la vista previa.",
      feature2Title: "Edición con IA y visual",
      feature2Body:
        "Ajusta texto, espaciado y estilo con controles visuales, o pide a tu agente de IA que cambie el diseño y las interacciones.",
      feature3Title: "Variantes de diseño en paralelo",
      feature3Body:
        "Pide a tu agente de IA distintas direcciones de diseño. Compáralas en el lienzo, elige un enfoque y sigue perfeccionándolo.",
      feature4Title: "Estilos de marca reutilizables",
      feature4Body:
        "Vincula un sistema de diseño con tus colores, tipografía y estilo. Úsalo para guiar nuevos diseños y revisiones en todo tu proyecto.",
      feature5Title: "Comentarios de revisión de diseño",
      feature5Body:
        "Fija el feedback a un elemento concreto para que el contexto quede claro. Envía un comentario a tu agente de IA para trabajar el cambio.",
      feature6Title: "Exportación HTML y traspaso de código",
      feature6Body:
        "Exporta HTML o un ZIP de tus archivos de diseño. Dale a un desarrollador o a un agente de programación el prototipo y el contexto para continuar la implementación.",
      finalCtaHeading: "Empieza tu próximo diseño",
      finalCtaBody:
        "Trae un brief. Explora las posibilidades. Perfecciona los detalles.",
      finalCtaButton: "Diseña gratis",
      s002: "describir",
      s003: "generar",
      s004: "Refinar",
      s005: "Todas las plantillas",
      s006: "Espacio de diseño de código abierto",
      s007: "Cree diseños y prototipos interactivos. Refine con herramientas familiares o realice ediciones conversacionales. Exporte a donde quiera.",
      s008: "Diseña algo",
      s009: "como funciona",
      s010: "Todo lo que necesitas",
      s011: "Un estudio prototipo con un agente que escribe y refina la fuente.",
      s012: "Prototipos HTML completos",
      s013: "Genere Alpine/Tailwind HTML autónomo que se represente en el iframe de vista previa y se pueda exportar directamente.",
      s014: "Generación de variantes",
      s015: "Comience desde varias direcciones, compárelas en la aplicación y siga perfeccionando el diseño más sólido.",
      s016: "Ajustar controles",
      s017: "Ajuste visualmente las variables de diseño comunes mientras el agente maneja cambios estructurales y de copia más importantes.",
      s018: "Ediciones conversacionales",
      s019: '"Haga que el título sea más llamativo", "pruebe con una paleta más cálida", "agregue un botón de CTA". El agente actualiza el HTML subyacente.',
      s020: "Design Sistemas",
      s021: "Guarde las preferencias del sistema de diseño reutilizables para que las nuevas generaciones se acerquen más al lenguaje de su producto.",
      s022: "Exportar a cualquier lugar",
      s023: "Exporte HTML, ZIP o PDF desde el prototipo generado cuando esté listo para compartirlo o entregarlo.",
      s024: "Vista previa del código fuente primero",
      s025: "La vista previa se representa desde el mismo HTML que edita el agente y utiliza la exportación, por lo que hay menos traducción entre el concepto y la transferencia.",
      s026: "Vista previa del iframe del prototipo generado",
      s027: "Artefactos HTML, ZIP y PDF exportables",
      s028: "Refinamiento conversacional",
      s029: "El agente edita la fuente del prototipo. Las instrucciones en inglés sencillo se convierten en cambios de copia, diseño, colores, espaciado e interacciones.",
      s030: '"Haz que esto parezca más premium"',
      s031: '"Pruebe una paleta de colores más oscura"',
      s032: '"Haz que el diseño del héroe sea más editorial"',
      s033: '"Genera tres variaciones de esto"',
      s034: "como se compara",
      s035: "Herramientas de maqueta estática",
      s036: "Generadores de un solo disparo",
      s037: "editor visual",
      s038: "Lo visual primero",
      s039: "Preguntar primero",
      s040: "Agente + vista previa + código",
      s041: "AI generación",
      s042: "Limitado/complementos",
      s043: "Mensaje de un solo disparo",
      s044: "Iterativo, conversacional",
      s045: "Salida editable",
      s046: "Archivo nativo de la herramienta",
      s047: "A menudo estático",
      s048: "Completar HTML/CSS/JS",
      s049: "Personalización",
      s050: "Solo complementos",
      s051: "Sólo aviso",
      s052: "Código fuente completo",
      s053: "Precios",
      s054: "Desde $15/mes por usuario",
      s055: "Créditos por imagen",
      s056: "Gratis y de código abierto",
      s057: "Comience en minutos",
      s058: "Empieza con la plantilla y comienza a generar prototipos interactivos con un agente que edita el código fuente.",
      s059: "Lea los documentos",
      s060: "Ver todas las plantillas",
      s061: "100 % gratis, de código abierto y personalizable.",
    },
    dispatch: {
      faq: {
        question1: "¿Qué es Agent-Native Dispatch?",
        answer1:
          "Agent-Native Dispatch es una app de orquestación de agentes de IA gratuita y de código abierto para un espacio de trabajo Agent-Native. Coordina solicitudes entre las apps conectadas, recibe mensajes de los canales admitidos, programa tareas recurrentes y gestiona integraciones compartidas.",
        question2: "¿Con qué apps puede trabajar Dispatch?",
        answer2:
          "Dispatch delega en las apps conectadas y disponibles en tu espacio de trabajo, como Analytics o Mail. Cada app gestiona sus propias tareas y datos. Configura las conexiones y los permisos correspondientes antes de pedirle a Dispatch que las use.",
        question3: "¿Puedo usar Dispatch desde Slack o Telegram?",
        answer3:
          "Sí. Configura el canal de mensajería y vincula tu identidad a tu cuenta del espacio de trabajo cuando sea necesario. Dispatch puede recibir solicitudes y devolver resultados a través de ese canal. Conectar un canal no le da automáticamente a cada remitente acceso a todas las apps.",
        question4: "¿Pueden los agentes ejecutar tareas según un horario?",
        answer4:
          "Sí. Configura una tarea recurrente y, si es necesario, un destino de entrega para sus resultados. Dispatch muestra la última ejecución, la próxima ejecución y el estado de error de la tarea para que puedas comprobar si se ejecutó correctamente.",
        question5:
          "¿Las aprobaciones de Dispatch cubren todo lo que hace un agente?",
        answer5:
          "No. En un espacio de trabajo de equipo, Dispatch puede exigir revisión de sus propios cambios en recursos y configuraciones compartidos. Las acciones dentro de las apps conectadas, como enviar un correo electrónico, siguen los controles de esas apps. La cola de aprobaciones de Dispatch no es una puerta universal para cada acción del agente.",
      },
      s001: "Dispatch captura de pantalla de la plantilla",
      heroEyebrow: "Dispatch",
      heroTitle: "Coordina tus agentes de IA desde un solo lugar",
      heroDescription:
        "Dispatch es una app de orquestación de agentes de IA gratuita y de código abierto para delegar trabajo a las apps de Agent-Native conectadas, programar tareas recurrentes y gestionar conexiones compartidas.",
      heroCta: "Delega una tarea",
      useCasesHeading: "¿Qué puedes hacer con Dispatch?",
      useCasesBody:
        "Pide ayuda a una app conectada, configura una actualización periódica o investiga una ejecución de agente que necesite atención.",
      useCase1Title: "Delega trabajo desde una sola conversación",
      useCase1Body:
        "Pide un resumen de métricas o un borrador de respuesta. Dispatch pasa la solicitud al agente de Analytics o Mail conectado y devuelve el resultado.",
      useCase2Title: "Configura actualizaciones recurrentes para el equipo",
      useCase2Body:
        "Programa un resumen diario de métricas o un boletín semanal desde tus apps conectadas. Elige un canal o una bandeja de entrada configurados donde deba llegar el resultado.",
      useCase3Title: "Investiga la actividad de los agentes",
      useCase3Body:
        "Consulta la última ejecución de una tarea y sus posibles errores. Usa los hilos y los detalles de monitorización disponibles para investigar qué ocurrió cuando un flujo de trabajo necesita atención.",
      keyFeaturesEyebrow: "Funciones clave",
      keyFeaturesHeading:
        "Todo lo que necesitas para delegar, programar y monitorizar",
      feature1Title: "Delegación entre apps",
      feature1Body:
        "Envía solicitudes a la app conectada que se encarga del trabajo. Cada app usa su propio agente, sus acciones y sus datos para responder.",
      feature2Title: "Conexiones de mensajería",
      feature2Body:
        "Conecta canales como Slack o Telegram para enviar solicitudes y recibir respuestas. Vincula identidades para que Dispatch sepa qué usuario del espacio de trabajo está preguntando.",
      feature3Title: "Tareas programadas",
      feature3Body:
        "Asigna un horario al trabajo recurrente. Comprueba si una tarea está activada, cuándo se ejecutó por última vez, su próxima ejecución y cualquier error registrado.",
      feature4Title: "Destinos de entrega guardados",
      feature4Body:
        "Guarda un canal de Slack, un chat de Telegram o una dirección de correo electrónico como destino de entrega. Reutilízalo para los resultados programados y comprueba el estado de la entrega.",
      feature5Title: "Integraciones compartidas",
      feature5Body:
        "Configura una conexión de proveedor una sola vez y concede acceso a las apps que la necesiten. Gestiona las conexiones compartidas y el acceso a las apps desde Dispatch.",
      feature6Title: "Aprobaciones de cambios en el espacio de trabajo",
      feature6Body:
        "Exige que otro administrador revise los cambios de Dispatch en recursos y configuraciones compartidos. Revisa las solicitudes pendientes y apruébalas o recházalas en un espacio de trabajo de equipo.",
      finalCtaHeading: "Empieza con una tarea conectada",
      finalCtaBody:
        "Elige las apps que necesitas y pídele a Dispatch que coordine el trabajo.",
      finalCtaButton: "Delega una tarea",
      s002: "+ Telegram incluido",
      s003: "Interagente",
      s004: "Memoria",
      s005: "Tareas recurrentes",
      s006: "Todas las plantillas",
      s007: "La base de operaciones de su agente",
      s008: "Hable con su agente desde Slack, Telegram o cualquier mensajero y se dirigirá a sus otras aplicaciones. Trabajos, memoria, aprobaciones y delegación A2A, todo en un solo lugar.",
      s009: "Probar",
      s010: "que puedes hacer",
      s011: "Dispatch es la puerta de entrada al mensajero para toda su pila de agentes nativos.",
      s012: "Mensajería bidireccional con contexto de hilo, respuestas de Block Kit y aprobaciones en línea. Habla desde cualquier lugar.",
      s013: "Las rutas Dispatch funcionan con sus otras aplicaciones nativas del agente a través del protocolo A2A. Mail, diapositivas, diseño: todo accesible desde un solo chat.",
      s014: "Trabajos recurrentes",
      s015: "Programe el agente para que se ejecute en un cron: reuniones diarias, resúmenes semanales, comprobaciones cada hora. Los resultados llegan a tu messenger.",
      s016: "Aprobaciones",
      s017: "Controle las acciones sensibles detrás de una aprobación con un solo toque en Slack. Configure por acción: enviar correo electrónico, publicar actualizaciones, ejecutar automatización.",
      s018: "Memoria de agente persistente",
      s019: "Dispatch recuerda el contexto de conversaciones, hilos y canales. Dígale sus preferencias una vez: las llevará adelante.",
      s020: "Aprendizajes capturados automáticamente de cada conversación",
      s021: "Ámbitos de memoria por usuario, por organización y global",
      s022: "Inspeccionar y editar lo que recuerda el agente.",
      s023: "Enrutamiento entre aplicaciones",
      s024: "Dispatch es el centro. Conecte sus otras aplicaciones nativas del agente y cada solicitud se enruta al agente que puede hacer el trabajo.",
      s025: '"Enviar una baraja al equipo de diseño" → Slides agente',
      s026: '"Responder al último correo electrónico de ventas" → Mail agente',
      s027: '"Resumir los eventos de este trimestre" → Analytics agente',
      s028: "Habla con tu agente desde cualquier lugar",
      s029: 'Envíe un mensaje de texto a su agente en Slack a las 7 AM, haga un seguimiento desde Telegram en el tren, obtenga una respuesta de Block Kit con el botón "Abrir hilo" para acceder a la conversación completa.',
      s030: '"¿Qué hay en mi calendario mañana?"',
      s031: '"Crea un mazo para todos los Monday"',
      s032: '"Realiza mi stand-up matutino a las 9 AM todos los días laborables"',
      s033: '"Dime cuando finalice el despliegue"',
      s034: "como se compara",
      s035: "Cerrado AI Asistentes",
      s036: "Enrutamiento entre aplicaciones",
      s037: "Por robot",
      s038: "Producto único",
      s039: "Definido por el proveedor",
      s040: "Persistente, con alcance, inspeccionable",
      s041: "código personalizado",
      s042: "Limitado",
      s043: "Personalización",
      s044: "Plomería SDK",
      s045: "Cerrado",
      s046: "Código fuente completo",
      s047: "Precios",
      s048: "Tarifas por aplicación",
      s049: "Desde $20/mes por usuario",
      s050: "Gratis y de código abierto",
      s051: "Comience en minutos",
      s052: "Empiece con la plantilla, conecte Slack o Telegram y coloque a su agente en cada conversación.",
      s053: "Lea los documentos",
      s054: "Ver todas las plantillas",
    },
    forms: {
      faq: {
        question1: "¿Qué es Agent-Native Forms?",
        answer1:
          "Agent-Native Forms es un creador de formularios con IA gratuito y de código abierto. Crea formularios y encuestas con un agente de IA, edita los campos visualmente, publica un enlace público y revisa o analiza las respuestas en la misma app.",
        question2: "¿Puedo editar un formulario después de que la IA lo cree?",
        answer2:
          "Sí. Cambia preguntas, etiquetas, opciones, campos obligatorios y el orden de los campos en el editor visual, o pide a tu agente de IA que haga los cambios. Ambas formas actualizan el mismo formulario. También puedes añadir preguntas condicionales basadas en respuestas anteriores.",
        question3: "¿Necesita alguien una cuenta para rellenar mi formulario?",
        answer3:
          "No. Cualquiera con el enlace público de un formulario publicado puede enviar una respuesta sin cuenta. Los formularios en borrador no son públicos, y los formularios cerrados dejan de aceptar nuevas respuestas.",
        question4: "¿Puedo recopilar comentarios anónimos?",
        answer4:
          "Sí. Activa el modo anónimo para omitir la identidad de quien responde y los metadatos de origen. También puedes omitir preguntas que pidan nombres, correos electrónicos u otros datos identificativos si quieres que las respuestas sigan siendo anónimas.",
        question5: "¿Puedo enviar las respuestas a Google Sheets o Slack?",
        answer5:
          "Sí, después de configurar un destino para el formulario. Slack y Discord usan URLs de webhook. Google Sheets requiere un endpoint de Google Apps Script desplegado que reciba los envíos; un enlace de hoja de cálculo por sí solo no funciona. También puedes usar un webhook o exportar las respuestas como CSV. Las exportaciones del agente de todas las respuestas en CSV o JSON requieren almacenamiento de archivos conectado.",
      },
      s001: "Forms captura de pantalla de la plantilla",
      heroEyebrow: "Forms",
      heroTitle: "Crea formularios con tu agente de IA",
      heroDescription:
        "Forms es un creador de formularios con IA gratuito y de código abierto para crear encuestas, formularios de inscripción y formularios de solicitud, con preguntas que puedes editar tú mismo y respuestas que tu agente de IA puede ayudarte a analizar.",
      heroCta: "Crear un formulario",
      useCasesHeading: "¿Qué puedes hacer con Forms?",
      useCasesBody:
        "Recopila comentarios de clientes, inscribe a personas en un evento o reúne los detalles que tu equipo necesita para gestionar una solicitud.",
      useCase1Title: "Recopila comentarios de clientes",
      useCase1Body:
        "Pregunta a tus clientes sobre su experiencia con valoraciones, preguntas de opción múltiple y respuestas escritas. Pide a tu agente de IA que resuma los comentarios que recibes.",
      useCase2Title: "Reúne inscripciones y registros",
      useCase2Body:
        "Crea un formulario para un webinar, evento o lista de espera de producto. Recopila datos de contacto y preferencias, y luego revisa o exporta los envíos.",
      useCase3Title: "Recopila solicitudes de proyectos",
      useCase3Body:
        "Ofrece a las personas un formulario para solicitudes de diseño, briefs de proyecto o soporte interno. Pide plazos, requisitos y otros detalles que tu equipo necesite.",
      keyFeaturesEyebrow: "Funciones clave",
      keyFeaturesHeading:
        "Todo lo que necesitas para crear, compartir y revisar",
      feature1Title: "Generación de formularios con IA",
      feature1Body:
        "Describe lo que quieres recopilar y tu agente de IA construye el formulario. Pídele que añada preguntas o revise los campos existentes.",
      feature2Title: "Edición visual de campos",
      feature2Body:
        "Edita etiquetas, opciones, campos obligatorios y el orden de las preguntas tú mismo. Elige tipos de campo como texto, correo electrónico, opción múltiple, fechas, valoraciones y escalas.",
      feature3Title: "Preguntas condicionales",
      feature3Body:
        "Muestra una pregunta de seguimiento cuando una respuesta anterior cumple una regla. Pide más detalles cuando alguien selecciona «Otro», por ejemplo.",
      feature4Title: "Enlaces públicos del formulario",
      feature4Body:
        "Publica un formulario y comparte su enlace. Define un mensaje de finalización o una redirección, y cierra el formulario cuando dejes de aceptar respuestas.",
      feature5Title: "Estadísticas y exportación de respuestas",
      feature5Body:
        "Revisa los envíos en una tabla o pide a tu agente de IA resúmenes y tendencias de las respuestas. Descarga la tabla de respuestas como CSV.",
      feature6Title: "Integraciones de envío",
      feature6Body:
        "Configura el envío a Slack, Discord, Google Sheets o un webhook. Cada nueva respuesta llega al destino que hayas configurado para ese formulario.",
      finalCtaHeading: "Crea tu próximo formulario",
      finalCtaBody: "Dile a tu agente de IA qué quieres recopilar.",
      finalCtaButton: "Crear un formulario",
      s002: "describir",
      s003: "generar",
      s004: "Ruta",
      s005: "Todas las plantillas",
      s006Primary: "La alternativa de código abierto AI a",
      s006Secondary: "Typeform y Google Forms",
      s007: "Genere un formulario completo a partir de un mensaje, refine los campos de forma conversacional y dirija los envíos a Slack, Discord, Google Sheets o webhooks. Sea dueño de sus datos y de su flujo de trabajo, sin tarifas por respuesta.",
      s008: "Probar",
      s009: "como funciona",
      s010: "Todo lo que necesitas",
      s011: "Un generador de formularios completo con AI integrado.",
      s012: "Todos los tipos de campo",
      s013: "Texto, correo electrónico, número, texto largo, selección, selección múltiple, casilla de verificación, radio, fecha, calificación y escala.",
      s014: "Edición de campos visuales",
      s015: "Actualice etiquetas, marcadores de posición, opciones, estado requerido y orden de campos en el editor o preguntándoselo al agente.",
      s016: "Estilo personalizado",
      s017: 'Haga coincidir su marca: colores, fuentes, diseño. O simplemente pídale al agente que "haga que parezca nuestro sitio de marketing".',
      s018: "Integraciones de envío",
      s019: "Envíe envíos estructurados a Slack, Discord, Google Sheets o un webhook cuando llegue cada respuesta.",
      s020: "Páginas públicas para compartir",
      s021: "Cada formulario obtiene una URL pública con SEO completo. Insértelo en cualquier sitio o aloje en su propio dominio.",
      s022: "Panel de envíos",
      s023: "Tabla ordenable, filtros, exportación CSV y vistas detalladas por envío. Todos los datos residen en su base de datos SQL.",
      s024: "Edición visual + conversacional",
      s025: "Arrastre campos, edite etiquetas, establezca validación. O simplemente describa el cambio y el agente actualizará el mismo esquema de formulario.",
      s026: "Reordenación de campos con arrastrar y soltar",
      s027: "Vista previa en vivo junto al editor",
      s028: "Deshacer/rehacer con historial completo",
      s029: "Creación de formularios conversacionales",
      s030: "Evite la rutina campo por campo. Describe el formulario una vez y luego refine con un lenguaje sencillo.",
      s031: '"Crear un formulario de solicitud de empleo"',
      s032: '"Agregar un menú desplegable de nivel de experiencia requerido"',
      s033: '"Hacer que el campo de correo electrónico sea obligatorio"',
      s034: '"Publique cada envío en Slack"',
      s035: "como se compara",
      s036: "AI Generadores de formularios",
      s037: "editor visual",
      s038: "Sí, vinculado a plantilla",
      s039: "Limitado/ninguno",
      s040: "Visual + agente + código",
      s041: "AI generación",
      s042: "Ninguno/básico",
      s043: "De un solo disparo, rígido",
      s044: "Iterativo, conversacional",
      s045: "Integraciones de envío",
      s046: "manuales",
      s047: "Limitado",
      s048: "Propiedad de los datos",
      s049: "servidores del proveedor",
      s050: "Alojado por el proveedor",
      s051: "Su base de datos SQL",
      s052: "Precios",
      s053: "Tarifas por respuesta",
      s054: "Suscripción",
      s055: "Gratis y de código abierto",
      s056: "Comience en minutos",
      s057: "Empieza con la plantilla y comienza a recopilar envíos de tu propiedad.",
      s058: "Lea los documentos",
      s059: "Ver todas las plantillas",
    },
    mail: {
      faq: {
        question1: "¿Qué es Agent-Native Mail?",
        answer1:
          "La plantilla Agent-Native Mail es gratuita y de código abierto. Es un cliente de correo electrónico para Gmail con un asistente de correo con IA. Lee y busca mensajes, resume conversaciones, redacta respuestas y organiza el correo desde la bandeja de entrada o con tu agente de IA.",
        question2: "¿Mail funciona con mi cuenta de Gmail actual?",
        answer2:
          "Sí. Conecta tu cuenta de Gmail actual para leer y enviar correo a través de Mail. Puedes conectar varias cuentas de Gmail y buscar en todas ellas. Mail no ofrece una dirección de correo nueva, y por ahora es compatible con Gmail en lugar de Outlook u otros proveedores de correo.",
        question3: "¿El agente de IA enviará correos sin mi aprobación?",
        answer3:
          "Cuando le pides al agente de IA que envíe un correo en el chat, necesita tu aprobación. Los envíos activados por automatizaciones también requieren aprobación, salvo que actives explícitamente el envío automático en la configuración de Mail. Puedes revisar y editar los borradores antes de enviarlos.",
        question4:
          "¿Puede la IA organizar mi bandeja de entrada automáticamente?",
        answer4:
          "Sí. Crea reglas en lenguaje natural para etiquetar, archivar, destacar con estrella o marcar como leídos los mensajes entrantes. Mail también admite filtros nativos de Gmail para condiciones como el remitente o el asunto. Los filtros de Gmail se ejecutan en Gmail y siguen funcionando aunque Mail esté cerrado.",
        question5:
          "¿Puede un compañero de equipo preparar un correo para que yo lo revise?",
        answer5:
          "Sí. Un compañero de equipo puede solicitar un borrador que aparece en tu cola de revisión. Ábrelo, edita el mensaje y envíalo cuando esté listo. Quien lo solicitó no puede enviarlo en tu nombre; quien es propietario del borrador o un administrador de la organización controla el envío.",
      },
      s001: "Mail captura de pantalla de la plantilla",
      heroEyebrow: "Mail",
      heroTitle: "Toma el control de tu bandeja de entrada con Jev",
      heroDescription:
        "Dile a Jev en lenguaje natural qué te importa. Mantendrá visibles los comentarios humanos de GitHub, destacará los mensajes de tu responsable y apartará las notificaciones de bots; después aprenderá de tus correcciones.",
      heroCta: "Gestiona tu bandeja de entrada",
      mobileArchiveToast:
        "Se archivaron 1.167 notificaciones de bots · se conservaron 4 comentarios de PR",
      useCasesHeading: "Una bandeja más inteligente, impulsada por Jev",
      useCasesBody:
        "Crea una regla en lenguaje natural. Jev da prioridad a las personas y conversaciones importantes, aplica las etiquetas adecuadas y archiva el correo repetitivo cuando llega.",
      useCase1Title: "Conserva a las personas. Archiva los bots.",
      useCase1Body:
        "Dile a Jev qué importa: mantén visibles en Product los comentarios de personas en pull requests de GitHub, archiva las notificaciones de bots y mueve los correos de tu responsable a Important. Ajusta cada regla con un prompt y mejora el filtro de spam con tus comentarios.",
      useCase2Title: "Cada correo, con su etiqueta",
      useCase2Body:
        "Jev etiqueta las conversaciones por su significado, no solo por palabras clave, para que las notas de clientes, los recibos y la investigación lleguen al lugar adecuado.",
      useCase3Title: "Automatiza el trabajo rutinario",
      useCase3Body:
        "Establezca reglas para etiquetar o archivar correo nuevo en segundo plano y luego revise el historial de ejecución cuando lo desee.",
      keyFeaturesEyebrow: "Funciones clave",
      keyFeaturesHeading:
        "Todo lo que necesitas para leer, escribir y organizar el correo",
      feature1Title: "clasificación por prioridad",
      feature1Body:
        "Clasifique los hilos entrantes por urgencia y contexto, de modo que los plazos y las personas que esperan una respuesta lleguen a la cima.",
      feature2Title: "Etiquetas contextuales de IA",
      feature2Body:
        "Clasifique los mensajes según el tema de la conversación y luego mantenga agrupados los correos similares a medida que llegan.",
      feature3Title: "Bandeja de entrada controlada por agentes",
      feature3Body:
        "Pídale al agente que busque, resuma, etiquete, archive, destaque o prepare una respuesta desde la bandeja de entrada que está viendo.",
      feature4Title: "Automatizaciones en segundo plano",
      feature4Body:
        "Aplique reglas en lenguaje sencillo a los mensajes entrantes e inspeccione las acciones que ha tomado Mail.",
      feature5Title: "Revisar antes de enviar",
      feature5Body:
        "Haga que el agente redacte o revise una respuesta, luego revísela y edítela antes de que salga de su bandeja de entrada.",
      feature6Title: "Un filtro de spam que aprende",
      feature6Body:
        "Marca como deseado un mensaje filtrado o señala el correo no deseado. Jev aprende de cada corrección y la aplica a mensajes similares.",
      finalCtaHeading: "Empieza con tu próximo correo",
      finalCtaBody:
        "Abre una conversación y pídele a tu agente de IA un resumen o un borrador de respuesta.",
      finalCtaButton: "Gestiona tu bandeja de entrada",
      s002: "Teclado primero",
      s003: "Clasificación de bandeja de entrada",
      s004: "Vistas",
      s005: "Personalizable",
      s006: "Todas las plantillas",
      s007Primary: "La alternativa de código abierto a",
      s007Secondary: "Superhuman y Gmail",
      s008: "Probar",
      s009: "La demostración alojada utiliza la aplicación Google compartida de Agent-Native para el acceso de Gmail, por lo que Google puede pedirle que confirme antes de continuar. Ejecútelo localmente para utilizar su propio cliente Google OAuth.",
      s010: "que puedes hacer",
      s011: "Todo lo que necesitas para reemplazar tu cliente de correo electrónico con una bandeja de entrada con tecnología AI de tu propiedad.",
      s012: "Atajos de teclado",
      s013: "AI Triaje",
      s014: "El agente lee su bandeja de entrada, muestra lo que importa, redacta respuestas y maneja los correos electrónicos de rutina automáticamente. Configure automatizaciones para el etiquetado y el archivado automáticos.",
      s015: "Búsqueda inteligente",
      s016: 'Búsqueda en lenguaje natural en toda tu bandeja de entrada. Los "correos electrónicos de la semana pasada sobre el presupuesto" simplemente funcionan.',
      s017: "Superación personal",
      s018: "El agente modifica la propia aplicación. ¿Necesita una carpeta, un filtro o una automatización personalizados? Sólo pregunta.",
      s019: "AI-Gestión de bandeja de entrada potenciada",
      s020: "Deje que el agente haga el trabajo pesado: clasificar, etiquetar, archivar y redactar respuestas a partir de instrucciones en lenguaje natural.",
      s021: "Etiquetado automático, clasificación por prioridad y reglas de archivo automático",
      s022: "AI-respuestas redactadas para mensajes de rutina",
      s023: "Resumen de hilos y elementos de acción",
      s024: "Redactar primero con el teclado",
      s025: "Escribe y envía correos electrónicos a la velocidad del pensamiento. Navegación completa con el teclado, atajos estilo Notion y dibujo asistido por AI.",
      s026: "Múltiples pestañas de borrador para redactar varios correos electrónicos a la vez",
      s027: "AI expande borradores cortos a correos electrónicos completos",
      s028: "Enviar recordatorios más tarde, posponer y hacer seguimiento",
      s029: "Flujos de trabajo de correo electrónico impulsados por agentes",
      s030: "El agente lee, redacta y organiza su correo electrónico a través del lenguaje natural. Cada flujo de trabajo es un script que puede inspeccionar y ampliar.",
      s031: '"Resumir mis correos electrónicos no leídos de esta semana"',
      s032: '"Redactar una respuesta al hilo de actualización para inversores"',
      s033: '"Archivar todos los boletines de más de 7 días"',
      s034: '"Encuentra todos los correos electrónicos que esperan una respuesta mía"',
      s035: "como se compara",
      s036: "Atajos de teclado",
      s037: "Básico",
      s038: "Excelente",
      s039: "Totalmente personalizable",
      s040: "AI asistencia",
      s041: "Redacción inteligente",
      s042: "AI responde",
      s043: "Agente completo: selección, reclutamiento, automatización",
      s044: "Personalización",
      s045: "Sólo ajustes",
      s046: "Solo temas",
      s047: "Código fuente completo",
      s048: "Propiedad de los datos",
      s049: "Servidores de Google",
      s050: "Alojado por el proveedor",
      s051: "Eres dueño del código",
      s052: "Precios",
      s053: "Libre / Espacio de trabajo",
      s054: "$30/mes por usuario",
      s055: "Gratis y de código abierto",
      s056: "Comience en minutos",
      s057: "Empieza con la plantilla, conecta tu proveedor de correo electrónico y comienza a administrar tu bandeja de entrada con AI.",
      s058: "Lea los documentos",
      s059: "Ver todas las plantillas",
      s060: "Nota de la demo alojada",
    },
    plan: {
      faq: {
        question1: "¿Qué es Agent-Native Plans?",
        answer1:
          "Agent-Native Plans es una herramienta de planificación visual gratuita y de código abierto para agentes de código. Revisa planes de implementación con diagramas, wireframes, código anotado y comentarios, o genera recapitulaciones visuales de cambios ya realizados.",
        question2: "¿Cómo uso Plans con mi agente de código?",
        answer2:
          "Instala las skills de planificación y el conector con `npx @agent-native/core@latest skills add visual-plan`, y completa el paso de autenticación de tu cliente. La guía de instalación cubre clientes como Claude Code y Codex. Usa `/visual-plan` para pedirle a tu agente un plan de implementación visual.",
        question3:
          "¿Puede mi agente actualizar un plan a partir de mis comentarios?",
        answer3:
          "Sí. Deja comentarios en el texto o fíjalos a un elemento visual, y pídele a tu agente que los lea y los resuelva. Puede actualizar el plan y responder en los hilos de revisión. Esto respalda tu proceso de revisión, pero no impide automáticamente que el agente cambie código.",
        question4: "¿Puedo usar Plans para revisar código que ya está escrito?",
        answer4:
          "Sí. Usa `/visual-recap` con un pull request, un commit, una branch o un diff para obtener una explicación visual del cambio. Usa la recapitulación para guiar tu revisión del código y los tests reales.",
        question5: "¿Dónde se guardan los planes, y puedo compartirlos?",
        answer5:
          "La instalación predeterminada conecta tu agente con la app Plans alojada. Los planes alojados nuevos son privados hasta que los compartes. Tu equipo puede revisar los planes compartidos en el navegador; comentar requiere una cuenta. También hay flujos de trabajo locales disponibles en la guía de configuración.",
      },
      s001: "Plans captura de pantalla de la app",
      heroEyebrow: "Plans",
      heroTitle: "Mira qué planea construir tu agente de código",
      heroDescription:
        "Plans es una herramienta de planificación visual gratuita y de código abierto para revisar el enfoque de tu agente de código, darle comentarios y entender los cambios de código mediante diagramas, wireframes y código anotado.",
      heroCta: "Planifica visualmente",
      useCasesHeading: "¿Qué puedes hacer con Plans?",
      useCasesBody:
        "Revisa un enfoque de implementación, perfecciona una interfaz o entiende un cambio ya realizado junto a tu agente de código.",
      useCase1Title: "Revisa la arquitectura antes de implementar",
      useCase1Body:
        "Pídele a tu agente de código que diagrame una función o refactorización propuesta. Revisa el flujo de datos, las dependencias y los posibles puntos de fallo antes de que empiece a cambiar código.",
      useCase2Title: "Perfecciona los cambios de interfaz",
      useCase2Body:
        "Revisa las pantallas y los flujos de usuario propuestos junto a tu agente de código. Señala los estados o interacciones que falten y pídele que actualice el plan.",
      useCase3Title: "Entiende los cambios de código ya realizados",
      useCase3Body:
        "Pídele a tu agente de código una recapitulación visual de un pull request, un commit o una branch. Revisa los cambios de comportamiento y los archivos afectados.",
      keyFeaturesEyebrow: "Funciones clave",
      keyFeaturesHeading:
        "Todo lo que necesitas para visualizar, revisar y comentar",
      feature1Title: "Diagramas de arquitectura",
      feature1Body:
        "Muestra flujos de solicitudes, relaciones entre sistemas y modelos de datos dentro de un plan. Pídele a tu agente de código que actualice los diagramas a medida que cambie el enfoque.",
      feature2Title: "Wireframes y prototipos",
      feature2Body:
        "Revisa los diseños de pantalla y las opciones de prototipo interactivo junto al plan de implementación. Comenta la interfaz propuesta antes de pedirle a tu agente que la construya.",
      feature3Title: "Recorridos de código anotado",
      feature3Body:
        "Lee archivos fuente con notas línea por línea y explicaciones de los cambios. Usa árboles de archivos para ver dónde encaja el trabajo propuesto dentro del código base.",
      feature4Title: "Comentarios y anotaciones",
      feature4Body:
        "Comenta el texto o fija anotaciones en un punto concreto de un elemento visual. Dirige tus preguntas a tu agente o a un compañero de equipo.",
      feature5Title: "Recapitulaciones visuales de código",
      feature5Body:
        "Usa `/visual-recap` para convertir un pull request, un commit, una branch o un diff existente en un recorrido con diagramas y explicaciones de los cambios.",
      feature6Title: "Compartir y exportar",
      feature6Body:
        "Comparte un plan para que tu equipo lo revise en el navegador. Expórtalo como HTML, Markdown, JSON o MDX cuando necesites una copia aparte.",
      finalCtaHeading: "Revisa visualmente tu próxima tarea de código",
      finalCtaBody: "Pídele un plan a tu agente y revisa los detalles juntos.",
      finalCtaButton: "Planifica visualmente",
    },
    slides: {
      faq: {
        question1: "¿Qué es Agent-Native Slides?",
        answer1:
          "Agent-Native Slides es un creador de presentaciones de IA gratuito y de código abierto. Crea decks con tu marca a partir de tus ideas y material de referencia con un agente de IA, luego edita las diapositivas tú mismo, preséntalas o expórtalas a PowerPoint.",
        question2:
          "¿Puedo editar las diapositivas después de que la IA las genere?",
        answer2:
          "Sí. Edita texto, diseño y estilo directamente en el editor visual, o pide al agente de IA que revise una diapositiva seleccionada. Puedes seguir puliendo la presentación después del primer borrador.",
        question3:
          "¿Puedo crear una presentación a partir de un deck o documento ya existente?",
        answer3:
          "Sí. Adjunta un deck o documento como material de referencia para una nueva presentación. Para trabajar directamente sobre el deck existente, impórtalo de forma explícita. Revisa las diapositivas importadas por si hay cambios de diseño o imágenes que faltan.",
        question4:
          "¿Puedo usar mis propios colores de marca, fuentes y logotipo?",
        answer4:
          "Sí. Aplica un sistema de diseño con los colores, la tipografía y los logotipos de tu marca, y reutilízalo en varios decks. También puedes aportar una presentación de referencia para guiar las decisiones de diseño del agente de IA.",
        question5: "¿Puedo usar mi presentación en PowerPoint o Google Slides?",
        answer5:
          "Exporta un archivo PPTX para abrirlo en PowerPoint. Para usar la presentación en Google Slides, impórtalo allí. Revisa las fuentes y los diseños después de exportar, porque pueden renderizarse de forma distinta entre editores.",
      },
      s001: "Slides captura de pantalla de la plantilla",
      heroEyebrow: "Slides",
      heroTitle: "Crea presentaciones con tu agente de IA",
      heroDescription:
        "Slides es un creador de presentaciones de IA gratuito y de código abierto para crear decks con tu marca a partir de tus ideas y material de referencia, con diapositivas que puedes editar tú mismo.",
      heroCta: "Crear un deck",
      useCasesHeading: "¿Qué puedes hacer con Slides?",
      useCasesBody:
        "Prepara un pitch, presenta un plan o comparte una actualización. Dale a tu agente de IA el material y el público que tienes en mente.",
      useCase1Title: "Crear presentaciones de ventas y pitch",
      useCase1Body:
        "Convierte el brief de tu producto en un deck para clientes potenciales o inversores. Adapta el mensaje al público ante el que vas a presentar.",
      useCase2Title: "Presentar planes y estrategias",
      useCase2Body:
        "Dale a tu agente de IA un brief de estrategia o un plan de lanzamiento para convertirlo en diapositivas que expliquen la dirección y los próximos pasos propuestos.",
      useCase3Title: "Compartir actualizaciones del negocio",
      useCase3Body:
        "Convierte notas de proyecto o informes de rendimiento en una presentación que muestre el progreso, explique los resultados y destaque lo que necesita atención.",
      keyFeaturesEyebrow: "Funciones clave",
      keyFeaturesHeading:
        "Todo lo que necesitas para crear, editar y presentar",
      feature1Title: "Generación de presentaciones con IA",
      feature1Body:
        "Empieza con un prompt, un documento o un deck de referencia. Dale a tu agente de IA el tema y el público para construir la presentación en torno a ellos.",
      feature2Title: "Edición con IA y visual",
      feature2Body:
        "Selecciona texto para que tu agente de IA lo revise, o edita tú mismo el texto, el diseño y el estilo directamente en la diapositiva.",
      feature3Title: "Estilos de marca reutilizables",
      feature3Body:
        "Guarda tus colores, fuentes y logotipos en un sistema de diseño. Aplícalo en varios decks para mantener las presentaciones coherentes con tu marca.",
      feature4Title: "Imágenes y logotipos",
      feature4Body:
        "Pide a tu agente de IA que genere imágenes, busque fotos o localice logotipos de empresas para usar en tus diapositivas.",
      feature5Title: "Colaboración en equipo",
      feature5Body:
        "Trabaja en los decks con tu equipo, deja comentarios en diapositivas concretas y restaura una versión anterior cuando lo necesites.",
      feature6Title: "Presentación y exportación",
      feature6Body:
        "Presenta a pantalla completa con notas del orador, comparte un enlace de visualización o exporta tu deck como archivo de PowerPoint.",
      finalCtaHeading: "Empieza tu próxima presentación",
      finalCtaBody: "Trae una idea, un brief o un deck ya existente.",
      finalCtaButton: "Crear un deck",
      s002: "describir",
      s003: "generar",
      s004: "Refinar",
      s005: "Todas las plantillas",
      s006Primary: "Presentaciones de diapositivas",
      s006Secondary: "Con tu marca y editables",
      s007: "Genera presentaciones con tu marca desde tu agente de IA, edita luego las diapositivas tú mismo y expórtalas donde quieras.",
      s008: "Probar",
      s009: "como funciona",
      s010: "Todo lo que necesitas",
      s011: "Un estudio de presentación completo con AI integrado.",
      s012: "Diseños de diapositivas prediseñados",
      s013: "Usa nuestras plantillas de diapositivas iniciales. Crea y reutiliza tus propias plantillas para más adelante.",
      s014: "Edición visual + de código",
      s015: "Haga clic para editar estilos, haga doble clic para ver texto. Cambie a HTML sin formato para obtener control total.",
      s016: "Generación de imágenes sin fricciones",
      s017: "Toma como referencia estilos y guías de marca. Elige entre las opciones generadas por Gemini AI.",
      s018: "Búsqueda de logotipos e imágenes",
      s019: "Busque logotipos de empresas a través de Logo.dev o Brandfetch. Google Imágenes para fotografías de archivo.",
      s020: "Arrastrar y soltar reordenamiento",
      s021: "Reordena las diapositivas en la barra lateral. Duplicar o eliminar con acciones de desplazamiento.",
      s022: "Modo de presentación",
      s023: "Pantalla completa con navegación por teclado, controles que se ocultan automáticamente y notas del orador.",
      s024: "Compartir y colaborar",
      s025: "Genere enlaces para compartir para acceso a presentaciones de solo lectura. Historial completo de deshacer/rehacer con entradas etiquetadas.",
      s026: "Compartir enlaces con acceso de solo lectura",
      s027: "Cmd+Z deshacer/rehacer con historial completo",
      s028: "Navega a cualquier punto de la historia.",
      s029: "Refinamiento conversacional",
      s030: "El agente edita las diapositivas directamente y UI se actualiza mediante sincronización de sondeo.",
      s031: '"Agranda el título"',
      s032: '"Agregue un gráfico en la diapositiva 3"',
      s033: '"Cambia el esquema de color a azul"',
      s034: '"Agregar notas del orador para la diapositiva 5"',
      s035: "como se compara",
      s036: "AI Generadores de diapositivas",
      s037: "editor visual",
      s038: "Sí, vinculado a plantilla",
      s039: "Limitado/ninguno",
      s040: "Visual + código + agente",
      s041: "AI generación",
      s042: "Básico/ninguno",
      s043: "De un solo disparo, rígido",
      s044: "Iterativo, conversacional",
      s045: "Generación de imágenes",
      s046: "Básico",
      s047: "Personalización",
      s048: "Solo temas",
      s049: "Sólo aviso",
      s050: "Código fuente completo",
      s051: "Precios",
      s052: "Gratis / por asiento",
      s053: "Suscripción",
      s054: "Gratis y de código abierto",
      s055: "Crea una presentación ahora",
      s056: "Elige tus preferencias de diseño y escribe un prompt para empezar. Siempre gratis.",
      s057: "Lea los documentos",
      s058: "Ver todas las plantillas",
      howItWorksDescribe:
        "Describe tu tema, audiencia y tono. Adjunta una presentación de referencia. Empieza en la interfaz o desde tu propio flujo de trabajo de IA.",
      signInIntegration:
        "Inicia sesión para acceder a Slides mediante una integración por webhook, MCP o A2A.",
      signIn: "Iniciar sesión",
      tryNow: {
        step: "Paso {{current}} de {{total}}",
        q1: "¿Qué tipo de presentación necesitas?",
        q1Pitch: "Pitch deck para inversores",
        q1Sales: "Presentación de ventas para clientes",
        q1Talk: "Apoyo para una charla o clase en vivo",
        q1Other: "Otra cosa",
        q1OtherPlaceholder: "Describe el tipo de presentación",
        q2Pitch: "¿Cuál es la empresa y la ronda de financiación?",
        q2Sales: "¿Qué vendes y a quién?",
        q2Talk: "¿De qué trata la charla y quién está en la sala?",
        q2Other: "¿Qué debería cubrir la presentación?",
        q2Detail:
          "Escribe unas notas o dame simplemente la URL de un sitio web",
        q2Placeholder: "Notas, o https://example.com",
        q3: "Dame un estilo a seguir",
        q3Detail:
          "Pega un sitio web para replicar su estilo, o elige un ambiente en su lugar",
        q3Placeholder: "https://example.com",
        q3VibeToggle: "¿No tienes sitio web? Elige un ambiente",
        q3VibeMinimal: "Minimalista y editorial",
        q3VibeBold: "Audaz y de alto contraste",
        q3VibeWarm: "Cálido y humano",
        q3VibeTechnical: "Técnico y con muchos datos",
        answerAction: "Añadir al prompt",
        composerLabel: "Tu prompt",
        composerPlaceholder:
          "Describe la presentación que quieres, o responde a las preguntas de arriba.",
        promptTip: "Consejo para el prompt",
        promptPlaceholder:
          "Sea específico. Diga para quién es, pegue sus notas o haga referencia a un diseño de sitio web...",
        submit: "Generar mi presentación",
        readyHint: "Tu prompt está listo: envíalo al agente.",
        promptDeck: "Crea {{deck}}.",
        promptSubject: "Esto es lo que debería cubrir: {{subject}}",
        promptStyleSite: "Replica la estética y el estilo de {{style}}.",
        promptStyleVibe: "Estilo: {{style}}.",
        promptClose:
          "Redacta la presentación completa con notas del orador y luego repasa el esquema conmigo.",
        deckPitch: "un pitch deck para inversores",
        deckSales: "una presentación de ventas para clientes",
        deckTalk: "una presentación de apoyo para una charla en vivo",
        designReference: "Referencia de diseño",
        websiteUrl: "URL del sitio web",
        websiteUrlPlaceholder: "https://example.com",
        crawlWebsite: "Inspeccionar sitio web",
        crawlError:
          "No pudimos inspeccionar este sitio. Es posible que bloquee el acceso automatizado. Prueba con otra URL o sube una referencia de diseño.",
        or: "o",
        uploadDesignReference: "Subir referencia de diseño",
        importDesignSystem: "Importar sistema de diseño",
        loginDesignSystems:
          "Inicia sesión para gestionar los sistemas de diseño.",
        promptCreatePrefix: "Crea una presentación de",
        deckTypeLabel: "Tipo de presentación",
        deckCapitalRaise: "captación de capital",
        deckOfferingMemorandum: "memorando de oferta",
        deckB2bSales: "ventas B2B",
        deckTeamMeeting: "agenda de reunión de equipo",
        deckLiveTalk: "apoyo para una charla en directo",
        promptDeckFor: "para",
        promptTextShouldBe: "El texto debe ser",
        textAmountLabel: "Cantidad de texto",
        textMinimal: "mínimo",
        textBrief: "breve",
        textThorough: "detallado",
        findingTitle: "título",
        findingDescription: "descripción",
        findingColors: "colores",
        findingFonts: "fuentes",
        findingPrimaryColor: "color principal",
        findingAccentColor: "color de acento",
        findingHeadingFont: "fuente de los encabezados",
        findingBodyFont: "fuente del cuerpo",
        styleGuidePrefix: "Guía de estilo para",
      },
    },
  },
  skillsPage: {
    metaTitle:
      "Skills de agente - Visual Plan, Visual Recap y Visual Edit para agentes de codigo",
    metaDescription:
      "Instala skills respaldadas por apps Agent-Native para que tu agente de codigo cree planes visuales, recapitulaciones de PR y edicion visual local.",
    metaOgDescription:
      "Dale a tu agente de codigo comandos slash impulsados por apps Agent-Native que puedes alojar, inspeccionar y personalizar.",
    metaKeywords:
      "skills de agente, visual plan, visual recap, visual edit, agente de codigo, Claude Code, Codex, revision de PR, planificacion, agent-native",
    heroTitle: "Dale nuevos superpoderes a tu agente de codigo",
    heroBody:
      "Instala skills respaldadas por apps Agent-Native que puedes personalizar por completo: planificacion visual antes de implementar, recapitulaciones visuales de PR despues de los cambios y edicion visual de flujos UI locales.",
    sectionTitle: "Skills respaldadas por apps para agentes de codigo",
    sectionBody:
      "Usa enlaces de apps alojadas y compartibles, archivos locales o una app autohospedada/personalizada; tu agente recibe instrucciones y la superficie MCP correspondiente cuando hace falta.",
    ctaBody:
      "Funciona con Claude Code, Codex, Cursor, Pi, OpenCode, GitHub Copilot / VS Code y agentes de codigo similares.",
    readVisualPlansDocs: "Leer la documentacion de Visual Plans",
    browseTemplates: "Explorar plantillas",
    visualPlan: {
      name: "Plan visual",
      tagline: "Revisa antes del codigo",
      description:
        "Convierte una tarea de codigo en un plan compartible con diagramas, notas de archivos y bocetos de UI opcionales.",
      feature1:
        "Ve la forma de la implementacion antes de que aterricen los cambios",
      feature2: "Comenta, revisa, aprueba o entrega",
      videoAriaLabel: "Video de demostracion de la skill Visual Plan",
    },
    visualRecap: {
      name: "Resumen visual",
      tagline: "Revisa despues de los cambios",
      description:
        "Convierte un PR o git diff en una recapitulacion compartible de que cambio y por que.",
      feature1: "Resume cambios de schema, API y archivos",
      feature2: "Opcionalmente publica un comentario fijo en el PR",
      videoAriaLabel: "Video de demostracion de la skill Visual Recap",
    },
    visualEdit: {
      name: "Edicion visual",
      tagline: "Edita flujos UI locales",
      description:
        "Abre una app localhost en ejecucion dentro de Design como pantallas respaldadas por URL para revision y edicion visual.",
      feature1: "Coloca flujos multipantalla desde URLs ordenadas",
      feature2: "Inspecciona, duplica y refina estados de rutas en vivo",
      videoAriaLabel: "Video de demostracion de la skill Visual Edit",
    },
  },
  downloadPage: {
    metaTitle: "Descarga Agent-Native para escritorio",
    metaDescription:
      "Instala apps de código abierto y personalízalas con mods. Consulta la disponibilidad de la app de escritorio para Mac, Windows y Linux.",
    getApp: "Obtener {{app}}",
    alreadyInstalled: "¿Ya tienes Agent-Native?",
    makeMod: "Crea tu propio mod",
    pickModApp: "Abre Mods y elige «Crear un mod» para {{app}}.",
    pickMod:
      "Abre Mods, elige «Crear un mod» y selecciona una aplicación compatible.",
    describeMod:
      "Describe el cambio a tu agente y pruébalo antes de guardarlo.",
    openMods: "Abrir Mods",
    setupApp: "{{app}} a tu manera",
    setupIntro: "**Añade funciones** y adapta {{app}} a tu forma de trabajar.",
    recommended: "Recomendado",
    getVia: "Obtener con Agent-Native",
    customizeApp:
      "Personaliza {{app}} y **añade funciones** describiendo lo que quieres.",
    appOnly: "Solo la app",
    standardWeb: "Abrir la versión estándar de {{app}}",
    standardWebNote:
      "Usa {{app}} en tu navegador sin las herramientas de personalización de Agent-Native.",
    appOnlyNote:
      "Descarga {{app}} sin las herramientas de personalización de Agent-Native.",
    viaTitle: "Obtener {{app}} con Agent-Native",
    viaSetup:
      "Instala primero Agent-Native. Luego añade {{app}} y pídele a la IA que lo personalice.",
    finishSetup: "Termina de configurar {{app}}",
    standard: "¿Prefieres la versión estándar?",
    downloadFrom: "Descargar desde {{host}}",
    openListing: "Ver la ficha de {{app}}",
    backHere: "Luego vuelve aquí.",
    chooseInstaller: "Elige un instalador",
    openInstaller: "Instalar Agent-Native",
    continueApp: "Continuar con {{app}}",
    returnHere:
      "En la ficha de {{app}}, elige «Obtener» para instalar la aplicación.",
    openApp: "Abrir {{app}} en Agent-Native",
    otherDownloads: "Otras descargas",
    chooseMac:
      "Para ver qué chip tiene tu Mac, abre el menú Apple y elige «Acerca de este Mac».",
    downloading: "Descargando Agent-Native",
    mobileTitle: "Continúa en tu ordenador",
    shareDesktop: "Compartir enlace de descarga",
    mailApp: "Enviar el enlace con tu app de correo",
    emailTitle: "Descarga Agent-Native para ordenador",
    emailHint:
      "Introduce tu correo electrónico para recibir un enlace de descarga para tu ordenador.",
    emailSend: "Enviarme el enlace por correo",
    emailSent: "Busca el enlace de descarga en tu bandeja de entrada.",
    emailError:
      "No se ha podido enviar el enlace. Vuelve a intentarlo más tarde.",
    emailBusy: "Enviando…",
    emailLimit: "Demasiadas solicitudes. Vuelve a intentarlo más tarde.",
    emailAddress: "Correo electrónico",
    afterInstall: "Después de instalar",
    findApp: "Buscar {{app}} en Apps y mods",
    notAvailable: "No disponible",
    cached: "Versión guardada {{version}}.",
    getNotified: "Recibir un aviso",
    title: "Descargar Agent-Native",
    body: "Disponible para Mac con chip de Apple. Apúntate a la lista de espera de Windows o Linux para recibir un correo cuando tu versión esté disponible.",
    bodyWithIntel:
      "Disponible para Mac con chip de Apple o Intel. Apúntate a la lista de espera de Windows o Linux para recibir un correo cuando tu versión esté disponible.",
    bodyWithLinux:
      "Disponible para {{mac}} y Linux. Apúntate a la lista de espera de Windows para recibir un correo cuando tu versión esté disponible.",
    bodyAvailable: "Disponible para {{platforms}}.",
    windowsEdgeWarning:
      "Si Edge te avisa de que esta descarga es poco frecuente, haz clic con el botón derecho en el archivo en Descargas y elige Conservar. Luego abre el menú junto a Eliminar y elige Conservar de todos modos.",
    installWindows:
      "Abre el archivo .exe descargado y sigue los pasos del instalador.",
    installLinux:
      "Haz ejecutable el archivo .AppImage descargado con chmod +x y ábrelo.",
    joined:
      "Ya estás en la lista. Te avisaremos por correo cuando esté disponible.",
    openDesktop: "Abrir Agent-Native",
    downloadInstaller: "Descargar instalador",
    downloadStarted: "Descarga iniciada",
    installMac:
      "Abre el archivo .dmg descargado, arrastra Agent-Native a Aplicaciones y ábrelo desde allí.",
    downloadAgain: "¿No funcionó? Intenta descargar de nuevo",
    loadError: "No se pudo cargar el instalador de escritorio más reciente.",
    mountError:
      "La página de descarga de escritorio no pudo encontrar su ruta en el espacio de trabajo. Pide al administrador del espacio que revise la configuración de la ruta de la aplicación.",
    checkingRelease: "Buscando la versión de escritorio más reciente...",
    retry: "Reintentar",
    unavailable: "Instalador no disponible para esta plataforma",
    allPlatforms: "Todas las plataformas",
    stable: "Estable",
    nightly: "Nightly",
    runFromSource: "Crea el tuyo",
    runFromSourceBody:
      "Crea una app de Agent-Native desde la línea de comandos y ejecútala localmente en macOS, Windows o Linux.",
    comingSoon: "Próximamente",
    platforms: {
      mac: {
        primary: "Descargar para Apple Silicon",
        primaryIntel: "Descargar para Intel",
        gridPrimary: "Apple Silicon",
        gridAlternative: "Intel",
      },
      windows: {
        primary: "Descargar para Windows (x64)",
        primaryArm64: "Descargar para Windows (arm64)",
      },
      linux: {
        primary: "Descargar para Linux (x64)",
        primaryArm64: "Descargar para Linux (arm64)",
        gridPrimary: "x64",
        gridAlternative: "arm64",
      },
    },
  },
  brandPage: {
    eyebrow: "Recursos de marca",
    title: "Logotipos de Agent-Native",
    body: "Descarga los logotipos y símbolos oficiales para artículos, presentaciones y proyectos de la comunidad. Los archivos SVG se mantienen nítidos a cualquier tamaño y admiten fondos transparentes.",
    horizontal: {
      title: "Logotipo horizontal",
      body: "La composición recomendada para cabeceras de artículos, sitios web, presentaciones y otros formatos anchos.",
    },
    symbol: {
      title: "Símbolo",
      body: "Usa el símbolo independiente para avatares, iconos de aplicaciones y espacios compactos.",
    },
    lightBackground: "Para fondos claros",
    darkBackground: "Para fondos oscuros",
    downloadSvg: "Descargar SVG",
    usage: {
      title: "Uso de la marca",
      clear: {
        title: "Mantén la claridad",
        body: "Conserva las proporciones del logotipo y deja suficiente espacio libre a su alrededor.",
      },
      contrast: {
        title: "Elige el contraste adecuado",
        body: "Usa la versión oscura sobre fondos claros y la versión clara sobre fondos oscuros.",
      },
      original: {
        title: "Usa el diseño original",
        body: "No cambies el color, recortes, gires, estires ni reorganices el logotipo o el símbolo.",
      },
    },
  },
  legal: {
    lastUpdated: "Última actualización: {{date}}",
    resources: {
      eyebrow: "Recursos legales",
      title: "Recursos legales de Agent-Native",
      intro:
        "Políticas legales independientes de Agent-Native para aplicaciones y servicios alojados.",
      agentNative: {
        title: "Políticas de Agent-Native",
        body: "Estas páginas adaptan el marco de políticas compartido al proyecto de código abierto y a los ejemplos alojados de Agent-Native.",
        terms: "Términos de servicio de Agent-Native",
        privacy: "Política de privacidad de Agent-Native",
      },
      builder: {
        title: "Políticas adicionales del servicio alojado",
        body: "Estas copias locales cubren el uso aceptable, las funciones de IA, las reglas de la plataforma, la suspensión y retirada, los derechos de autor y las solicitudes de las autoridades. Prevalece la versión en inglés.",
      },
      links: {
        terms: "Acuerdo de servicios SaaS",
        privacy: "Política de privacidad",
        acceptableUse: "Política de uso aceptable",
        aiTerms: "Términos de IA",
        platformRules: "Reglas de la plataforma",
        takedown: "Política de suspensión, retirada y gestión de datos",
        lawEnforcement: "Política para solicitudes de las fuerzas del orden",
      },
      notIncluded: {
        title: "Términos comerciales no incluidos",
        body: "Agent-Native no tiene planes de pago ni contratos empresariales. No se incluyen materiales comerciales como SLA empresariales, condiciones de soporte, DPA, adendas de seguridad, servicios profesionales ni tarifas.",
      },
    },
    privacy: {
      eyebrow: "Política de privacidad",
      title: "Agent-Native aplicaciones alojadas",
      intro:
        "Esta política explica cómo Builder.io recopila, usa, comparte y retiene datos cuando opera aplicaciones alojadas, plantillas alojadas, demostraciones y extensiones oficiales del navegador de Agent-Native.",
      scopeCards: {
        hosted: {
          title: "Aplicaciones alojadas",
          body: "Cubierto cuando Builder.io opera el servicio Agent-Native o la plantilla alojada para usted.",
        },
        openSource: {
          title: "Código abierto",
          body: "No se cubre el uso del código fuente con licencia MIT.",
        },
        selfHosted: {
          title: "Autohospedado",
          body: "No está cubierto para bifurcaciones, personalizaciones o implementaciones operadas por otra persona.",
        },
      },
      sections: {
        scope: "Alcance",
        information: "Información que recopilamos",
        cookies: "Cookies y analítica",
        clipsExtension: "Extensión de Chrome Agent-Native Clips",
        use: "Cómo utilizamos la información",
        sharing: "Compartir y terceros",
        chromeLimitedUse: "Chrome Web Store uso limitado",
        retention: "Retención y eliminación",
        security: "Seguridad",
        changes: "Cambios y contacto",
      },
      paragraphs: {
        scope1:
          "Agent-Native es de código abierto y el código fuente está disponible bajo la licencia MIT. Esta política se aplica únicamente a aplicaciones alojadas y servicios operados por Builder.io para usuarios de Agent-Native. No se aplica al uso del código por parte de otra persona, incluidas bifurcaciones, plantillas personalizadas, implementaciones privadas o versiones autohospedadas. Si opera su propia implementación, es responsable de sus propias prácticas de datos y política de privacidad.",
        scope2Prefix:
          "Esta política está destinada a complementar la política más amplia de Builder.io.",
        scope2Suffix:
          "para el comportamiento de la aplicación alojada Agent-Native.",
        cookies:
          "El sitio de documentación y las aplicaciones alojadas de Agent-Native pueden usar cookies necesarias para autenticación y seguridad, guardar preferencias como el idioma o el tema, y tecnologías analíticas configuradas. El sitio de documentación puede cargar Google Analytics o Google Tag Manager cuando la implementación los configura, y el servicio alojado puede usar analítica propia para medir la fiabilidad y el uso de funciones. No usamos el contenido de las aplicaciones alojadas para publicidad de terceros. Puedes controlar las cookies desde la configuración del navegador, aunque desactivar las necesarias puede impedir el inicio de sesión u otras funciones.",
        clips1:
          "Agent-Native Clips Chrome extension le ayuda a iniciar grabaciones basadas en navegador y, cuando está habilitado, adjuntar diagnósticos del navegador a un clip. Puede recopilar la fuente de captura seleccionada, la cámara y el micrófono que elija incluir, el título de la pestaña activa y la URL, y el estado de autenticación necesario para conectar la extensión al Clips alojado.",
        clips2:
          "Los registros de desarrollador son opcionales. Cuando está habilitada, la extensión puede recopilar mensajes de consola redactados, excepciones JavaScript y recuperar metadatos/XHR como método, URL, estado, tiempo y detalles de falla de la pestaña seleccionada mientras una grabación está activa. La extensión no está diseñada para recopilar cuerpos de solicitud, cuerpos de respuesta, cookies o encabezados de autorización.",
        clipsAnchor:
          "Para divulgaciones Chrome Web Store, utilice esta sección como ancla de extensión de la política de privacidad:",
        sharing1:
          "No vendemos datos de aplicaciones alojadas Agent-Native ni los utilizamos para publicidad de terceros. Compartimos datos con proveedores de servicios que ayudan a operar el servicio alojado, como infraestructura en la nube, almacenamiento, autenticación, correo electrónico, observabilidad, AI y proveedores de transcripción, cuando esos servicios son necesarios para la función que utiliza.",
        sharing2:
          "Cuando conecta una integración, la aplicación alojada puede enviar o recibir datos de ese proveedor de acuerdo con su configuración y los propios términos del proveedor. También podemos divulgar información cuando sea necesario por motivos de seguridad, prevención de abusos, cumplimiento legal o para proteger a los usuarios y el servicio.",
        chromeLimitedUse:
          "Para Agent-Native Clips Chrome extension, nuestro uso de la información recibida de Chrome extension APIs se adhiere a la Política de datos de usuario Chrome Web Store, incluidos los requisitos de uso limitado. La actividad del navegador recopilada por la extensión se utiliza para proporcionar el flujo de trabajo de diagnóstico y grabación de cara al usuario, no para publicidad, reventa, solvencia crediticia o elaboración de perfiles no relacionados.",
        retention1:
          "Conservamos los datos de las aplicaciones alojadas durante el tiempo que sea necesario para brindar el servicio, mantener el historial del espacio de trabajo, cumplir con las obligaciones, resolver disputas o mejorar la confiabilidad y la seguridad. Los usuarios pueden eliminar clips, documentos, recursos y otro contenido de aplicaciones alojadas a través de los controles de aplicaciones relevantes, cuando estén disponibles.",
        retention2:
          "El contenido eliminado puede permanecer en copias de seguridad, registros o registros de auditoría durante un período limitado antes de eliminarse según los cronogramas de retención operativos.",
        security:
          "Utilizamos medidas de seguridad administrativas, técnicas y organizativas razonables diseñadas para proteger los datos de las aplicaciones alojadas, incluidos controles de acceso, cifrado de transporte, monitoreo y prácticas de seguridad operativa. Ningún servicio en línea puede garantizar una seguridad perfecta, por lo que los usuarios deben evitar incluir secretos o información confidencial en grabaciones o mensajes a menos que tengan la intención de compartir esa información con la aplicación alojada.",
        changes1:
          "Podemos actualizar esta política a medida que cambien las aplicaciones alojadas Agent-Native. La fecha de actualización en la parte superior de la página muestra cuándo se revisó la política por última vez.",
        changes2Prefix:
          "Para solicitudes o preguntas sobre privacidad, comuníquese con Builder.io a través de los canales de soporte y privacidad enumerados en la",
      },
      dataCategories: {
        account: {
          title: "Información de cuenta y espacio de trabajo",
          body: "Nombre, dirección de correo electrónico, membresía de la organización, identificadores de autenticación y configuraciones de aplicaciones utilizadas para iniciar sesión y mantener separados los espacios de trabajo alojados.",
        },
        hostedContent: {
          title: "Contenido de la aplicación alojada",
          body: "Content usted crea o carga en plantillas alojadas Agent-Native, como grabaciones, transcripciones, documentos, comentarios, tareas, indicaciones, respuestas de agentes, archivos y configuración.",
        },
        integrations: {
          title: "Datos de integración conectados",
          body: "Datos de los servicios que elige conectarse, como calendario, Slack, correo electrónico, almacenamiento o herramientas de desarrollo, limitados a los alcances y flujos de trabajo que se muestran en la aplicación alojada.",
        },
        usage: {
          title: "Uso y datos técnicos",
          body: "Dispositivo, navegador, dirección IP, registros de diagnóstico, uso de páginas y funciones, errores y eventos de seguridad utilizados para operar, proteger y mejorar los servicios alojados.",
        },
      },
      uses: {
        provide:
          "Proporcionar, sincronizar y operar aplicaciones Agent-Native alojadas y sus flujos de trabajo de agentes.",
        transform:
          "Registre, transcriba, resuma, busque, comparta o transforme contenido cuando le solicite a la aplicación alojada que lo haga.",
        auth: "Autentique usuarios, administre organizaciones, aplique controles de acceso y evite abusos.",
        support:
          "Depure incidentes, brinde soporte, mida la confiabilidad y mejore la experiencia del producto alojado.",
        comply:
          "Cumplir con las obligaciones legales, de seguridad y de plataforma.",
      },
      links: {
        builderPrivacy: "Política de privacidad",
        builderPrivacyFull: "Builder.io Política de privacidad",
      },
    },
    about: {
      eyebrow: "Acerca de Agent-Native",
      title: "Aplicaciones de código abierto para agentes y personas",
      intro:
        "Agent-Native es un framework de código abierto para crear aplicaciones donde los agentes de IA y las interfaces comparten las mismas acciones, datos y estado de aplicación.",
      sections: {
        project: {
          title: "Un modelo operativo compartido",
          body: "Agent-Native trata al agente y a la interfaz como socios iguales. Una sola acción puede alimentar un control de UI, una herramienta del agente, un endpoint HTTP, una capacidad MCP o A2A, un comando CLI y un flujo auditable. El estado SQL compartido mantiene alineadas la vista humana y la del agente.",
        },
        openSource: {
          title: "Código abierto por defecto",
          body: "El código fuente está disponible bajo la licencia MIT en el repositorio BuilderIO/agent-native. Los desarrolladores pueden inspeccionarlo, ejecutarlo localmente, elegir sus proveedores de base de datos y modelos, y adaptarlo a su producto. Los servicios alojados se operan por separado de los forks y despliegues propios.",
        },
        hosted: {
          title: "Alojado y autohospedado",
          body: "Builder.io opera las aplicaciones alojadas y la documentación de Agent-Native en agent-native.com. El framework también está diseñado para equipos que quieren desplegar y mantener sus propias aplicaciones. Los mismos contratos de acciones, límites de acceso, instrucciones de agente y protocolos públicos se pueden revisar en el código y la documentación.",
        },
        community: {
          title: "Construido en público",
          body: "El proyecto se desarrolla abiertamente mediante issues, pull requests, documentación y la comunidad de Agent-Native. Lee la documentación para aprender la arquitectura, revisa el código para verificar una implementación o únete a la comunidad para hablar de un caso de uso o contribuir con un cambio.",
        },
      },
    },
    contact: {
      eyebrow: "Contacto",
      title: "Contacta con Builder.io sobre Agent-Native",
      intro:
        "Usa los canales de soporte, código y comunidad para hacer preguntas, informar problemas, proponer mejoras o comunicar una preocupación de seguridad sobre Agent-Native.",
      emailLabel: "Enviar correo a support@builder.io",
      sections: {
        support: {
          title: "Soporte del producto y servicio alojado",
          body: "Para preguntas sobre una aplicación alojada, acceso a una cuenta, un problema de documentación o un comportamiento que no puedas resolver, escribe a support@builder.io. Incluye la URL pública, una descripción reproducible y cualquier identificador de solicitud o ejecución. No incluyas contraseñas, claves API, tokens ni datos privados.",
        },
        source: {
          title: "Proyecto de código abierto y comunidad",
          body: "Usa el repositorio de GitHub para errores del código, propuestas, pull requests y debates de implementación. Discord sirve para preguntas que se benefician de la conversación con otros desarrolladores. Busca primero en los issues y la documentación para dar a los mantenedores el contexto necesario.",
        },
        security: {
          title: "Informes de seguridad",
          body: "No publiques una vulnerabilidad sin corregir en un issue o chat público. Contacta con Builder.io por el canal de seguridad disponible y proporciona solo los datos necesarios para reproducir y evaluar el informe. Mantén las credenciales, los datos privados y el material de explotación fuera de las solicitudes normales.",
        },
        legal: {
          title: "Legal y privacidad",
          body: "Para preguntas de privacidad, revisa la política de privacidad de Agent-Native y los recursos legales de Builder.io antes de contactar con soporte. Builder.io, Inc. está en 95 3rd Street, 2nd Floor, San Francisco, CA 94103, Estados Unidos. Los términos del servicio alojado y las responsabilidades de autohospedaje están en los Términos de Servicio.",
        },
      },
    },
    terms: {
      eyebrow: "Términos de servicio",
      title: "Agent-Native aplicaciones alojadas",
      intro:
        "Estos términos se aplican cuando Builder.io opera Agent-Native aplicaciones alojadas, plantillas alojadas, demostraciones y servicios alojados oficiales para usted.",
      scopeCards: {
        hosted: {
          title: "Aplicaciones alojadas",
          body: "Cubierto cuando usa una aplicación o plantilla Agent-Native operada por Builder.io.",
        },
        openSource: {
          title: "Código abierto",
          body: "El código fuente con licencia MIT permanece disponible bajo su licencia de código abierto.",
        },
        selfHosted: {
          title: "Autohospedado",
          body: "Las implementaciones independientes operadas por usted o por otra persona no son servicios alojados Builder.io.",
        },
      },
      sections: {
        scope: "Alcance y términos relacionados",
        hostedService: "Servicio alojado",
        accounts: "Cuentas y espacios de trabajo",
        content: "Tu contenido y permisos",
        agents: "Agentes, salidas AI e integraciones",
        acceptableUse: "Uso aceptable",
        openSource: "Código abierto y autohospedaje",
        suspension: "Suspensión y terminación",
        disclaimers: "Descargos de responsabilidad y responsabilidad",
        changes: "Cambios y contacto",
      },
      paragraphs: {
        scope1:
          "Agent-Native es de código abierto y su código fuente está disponible bajo la licencia MIT. Estos términos se aplican únicamente a aplicaciones alojadas y servicios operados por Builder.io para usuarios de Agent-Native. No rigen las bifurcaciones, las plantillas personalizadas, las implementaciones privadas ni las versiones autohospedadas operadas fuera de Builder.io.",
        scope2Prefix:
          "Estos términos complementan los términos más amplios de Builder.io.",
        scope2Middle: "y el Agent-Native",
        scope2Suffix:
          "Si utiliza una aplicación Agent-Native alojada en nombre de una empresa u organización, declara que tiene autoridad para aceptar estos términos para esa organización.",
        scope3:
          "Agent-Native no tiene planes de pago ni suscripciones de alojamiento de pago. Los términos comerciales de Builder.io, como formularios de pedido, tarifas, soporte empresarial, niveles de servicio y anexos de tratamiento de datos, no forman parte de esta oferta salvo que se acuerden por escrito por separado.",
        hostedService:
          "Builder.io puede proporcionar aplicaciones, plantillas, demostraciones, espacios de trabajo compartidos, extensiones de navegador y flujos de trabajo de agentes relacionados alojados en Agent-Native. El servicio alojado puede actualizarse, limitarse, suspenderse o discontinuarse a medida que evoluciona el producto.",
        accounts1:
          "Usted es responsable de la exactitud de la información de la cuenta, la actividad de su cuenta y de mantener seguras las credenciales. Las aplicaciones alojadas Agent-Native pueden incluir funciones de organización, invitaciones, recursos compartidos, integraciones conectadas y controles de acceso específicos de la aplicación. Invita únicamente a usuarios y conecta servicios que estés autorizado a utilizar.",
        accounts2:
          "Si cree que una cuenta, espacio de trabajo, integración o recurso compartido se ha visto comprometido o utilizado indebidamente, comuníquese con el soporte de Builder.io de inmediato.",
        content1:
          "Usted conserva la propiedad del contenido que crea, carga, graba, importa o conecta a aplicaciones alojadas Agent-Native. Usted otorga a Builder.io el permiso limitado necesario para alojar, procesar, transmitir, mostrar, transformar, analizar y almacenar ese contenido para que la aplicación alojada y los flujos de trabajo de sus agentes puedan operar.",
        content2:
          "Usted es responsable de tener los derechos y permisos necesarios para el contenido, las grabaciones, las indicaciones, los archivos, las credenciales y los datos de integración conectados que proporciona al servicio.",
        agents1:
          "Las aplicaciones Agent-Native alojadas pueden ejecutar agentes, herramientas, automatizaciones e integraciones de proveedores AI según su solicitud. La salida generada por AI puede ser incompleta, inexacta o inadecuada para un uso particular. Revise resultados, acciones, exportaciones y mensajes importantes antes de confiar en ellos.",
        agents2:
          "Cuando conecta servicios de terceros, su uso de esos servicios permanece sujeto a sus propios términos, límites, permisos y prácticas de privacidad.",
        openSource:
          "Estos términos no cambian la licencia de código abierto para el código Agent-Native. Si descarga, bifurca, modifica o aloja automáticamente Agent-Native, la licencia MIT y los términos que establezca para su propia implementación rigen ese uso. Usted es responsable de la seguridad, la privacidad, el cumplimiento, las operaciones y la asistencia al usuario de las implementaciones que opera.",
        suspensionPrefix:
          "Builder.io puede suspender o restringir el acceso a los servicios alojados de Agent-Native cuando sea necesario para proteger a los usuarios, cumplir con la ley, prevenir abusos, abordar riesgos de seguridad u operar el servicio. Puede dejar de utilizar el servicio alojado en cualquier momento. Algunos datos pueden permanecer en copias de seguridad, registros o registros de auditoría durante un período limitado, como se describe en la",
        disclaimers1:
          "Los servicios alojados de Agent-Native se brindan tal como están y según están disponibles, sujetos a la ley aplicable y a cualquier acuerdo escrito por separado que tenga con Builder.io. Builder.io no garantiza que las aplicaciones alojadas, integraciones, automatizaciones o salidas de AI sean ininterrumpidas, estén libres de errores o cumplan con todos los requisitos.",
        disclaimers2Prefix:
          "En la medida máxima permitida por la ley, la responsabilidad de Builder.io por los servicios alojados de Agent-Native está limitada como se describe en la política más amplia de Builder.io.",
        disclaimers2Suffix: "u otro acuerdo escrito que se aplique a su uso.",
        changes1:
          "Podemos actualizar estos términos a medida que cambien las aplicaciones alojadas Agent-Native. La fecha de actualización en la parte superior de la página muestra cuándo se revisaron los términos por última vez.",
        changes2Prefix:
          "Si tiene preguntas sobre estos términos, comuníquese con Builder.io a través de los canales de soporte enumerados en Builder.io.",
      },
      hostedServicePoints: {
        create:
          "Cree y opere espacios de trabajo alojados Agent-Native y aplicaciones de plantilla.",
        workflows:
          "Ejecute flujos de trabajo, acciones, automatizaciones e integraciones de agentes que elija utilizar.",
        store:
          "Almacene el contenido de la aplicación alojada, la configuración, los datos de la organización y el estado de la cuenta conectada necesarios para brindar el servicio.",
        improve:
          "Mida, proteja, depure y mejore los servicios alojados Agent-Native.",
      },
      acceptableUse: {
        laws: "No utilice aplicaciones alojadas Agent-Native para violar leyes, infringir derechos o dañar a personas o sistemas.",
        bypass:
          "No intente eludir los controles de acceso, los límites de tarifas, los límites de seguridad o el aislamiento de los inquilinos.",
        malware:
          "No cargue malware, material de robo de credenciales ni contenido diseñado para interrumpir el servicio.",
        spam: "No utilice el servicio para enviar spam, raspar sin autorización ni abusar de los proveedores conectados.",
        sensitive:
          "No coloque secretos ni datos confidenciales regulados en aplicaciones alojadas a menos que esté autorizado y la aplicación sea apropiada para ese uso.",
      },
      links: {
        builderTerms: "Términos de servicio",
        privacyPolicy: "Política de privacidad",
      },
    },
  },
  nav: {
    mods: "Mods",
    cli: "CLI",
    legacyApps: "Apps anteriores",
    headlessApps: "Apps sin interfaz",
    modStart: "Inicio rápido",
    modManage: "Gestionar apps y mods",
    modPublish: "Crear y publicar mods",
    modReference: "Referencia de la CLI",
    overview: "Visión general",
    coreArchitecture: "Arquitectura central",
    dataAuthGovernance: "Datos, autenticación y gobernanza",
    usingYourAgent: "Usar tu Agent",
    agentResources: "Recursos del Agente",
    integrations: "Integraciones",
    advancedRuntime: "Avanzado: extender el runtime",
    templatesSection: "Apps",
    gettingStarted: "Primeros pasos",
    createWithAgent: "Crear con un agente",
    gettingStartedActions: "Add an Action",
    gettingStartedPages: "Add a Page",
    whatIsAgentNative: "¿Qué es Agent-Native?",
    agentSurfaces: "Superficies del Agent",
    agentNativeConfig: "Agent-Native Config",
    keyConcepts: "Conceptos clave",
    agentNativeToolkit: "Toolkit",
    toolkitOverview: "Resumen",
    toolkitFoundations: "Fundamentos",
    toolkitUiPrimitives: "Primitivas de UI",
    customDesignSystem: "Sistemas de diseño personalizados",
    toolkitEditorsCanvases: "Editores y lienzos",
    toolkitContextKnowledge: "Contexto y conocimiento",
    toolkitSharing: "Compartir",
    toolkitCollaboration: "Colaboración",
    toolkitSettings: "Ajustes",
    toolkitOrgTeam: "Organización y equipo",
    toolkitSetupConnections: "Configuración y conexiones",
    toolkitCommandNavigation: "Comandos y navegación",
    toolkitResources: "Recursos",
    toolkitAgentUx: "UX del agente",
    toolkitDashboard: "Panel",
    toolkitChatHistory: "Historial de chats",
    toolkitAgentPage: "Página del agente",
    toolkitNotifications: "Notificaciones",
    toolkitHistory: "Historial",
    toolkitCommentsReview: "Comentarios y revisión",
    toolkitObservability: "Observabilidad",
    featureKits: "Kits de funciones",
    appChrome: "Marco de la app",
    capabilityPackages: "Paquetes de capacidad",
    capabilityPackagesOverview: "Resumen",
    packageLifecycle: "Ciclo de vida de paquetes",
    versioningAndStability: "Versiones y estabilidad",
    templatesOverview: "Plantillas",
    pureAgentApps: "Apps orientadas a la automatización",
    faq: "FAQ",
    server: "Servidor",
    serverOverview: "Resumen",
    serverMiddleware: "Middleware",
    serverPlugins: "Plugins",
    serverRoutes: "Rutas",
    client: "Cliente",
    clientOverview: "Resumen",
    clientDataSync: "Datos y sincronización",
    clientAgentChat: "Chat del Agent",
    clientAdvanced: "Avanzado",
    clientSyncInternals: "Sincronización interna",
    clientEntryPoints: "Puntos de entrada",
    routing: "Rutas",
    actions: "Acciones",
    actionsPackageSection: "Paquete de Actions",
    actionsPackageOverview: "Resumen",
    actionsPackageQuickstart: "Inicio rápido",
    actionsPackageWhy: "¿Por qué Actions?",
    actionsPackageIntegrations: "Integraciones",
    actionsPackageNext: "Next.js",
    actionsPackageVite: "Vite",
    actionsPackageSolid: "SolidJS",
    actionsPackageVue: "Vue y Nuxt",
    actionsPackageSvelte: "Svelte y SvelteKit",
    actionsPackageServers: "Otros frameworks y servidores",
    actionsPackageSurfaces: "CLI, MCP y SDKs de IA",
    actionsPackageAuthMigration: "Autenticación y migración",
    actionsPackageBeyond: "Más allá de Actions",
    actionsOverview: "Resumen",
    actionsDefining: "Definir acciones",
    actionsAccessControl: "Acceso y autorización",
    actionsRunContext: "Contexto de ejecución",
    actionsOtherSurfaces: "Otras superficies",
    actionsAdvanced: "Avanzado y heredado",
    actionsAgentTools: "Acceso del Agente en Producción",
    publicAgentWeb: "Agent Web público",
    database: "Base de datos",
    databaseProviders: "Proveedores de bases de datos",
    databaseNeon: "Neon Postgres",
    databaseSupabase: "Supabase Postgres",
    databasePrismaPostgres: "Prisma Postgres",
    databaseAwsRds: "Amazon RDS for PostgreSQL",
    databaseCloudSql: "Cloud SQL for PostgreSQL",
    databaseAzurePostgres: "Azure Database for PostgreSQL",
    databasePostgres: "Plain Postgres",
    internationalization: "Internacionalización",
    localFileMode: "Modo de archivos locales",
    fileUploads: "Subidas de archivos",
    stagedUploads: "Subidas escalonadas",
    deployment: "Despliegue",
    deploymentOverview: "Resumen",
    deploymentProviders: "Proveedores de hosting",
    deploymentProduction: "Producción y avanzado",
    deployAnApp: "Desplegar una aplicación",
    workspaceDeployment: "Despliegue del Workspace",
    deploymentNodeDocker: "Node.js",
    deploymentDocker: "Docker",
    deploymentVercel: "Vercel",
    deploymentNetlify: "Netlify",
    deploymentCloudflare: "Cloudflare",
    deploymentRender: "Render",
    deploymentKoyeb: "Koyeb",
    deploymentDenoDeploy: "Deno Deploy",
    deploymentAzureStaticWebApps: "Azure Static Web Apps",
    deploymentAwsLambda: "AWS Lambda",
    deploymentAwsAmplify: "AWS Amplify",
    deploymentOtherPlatforms: "Otras Plataformas",
    ssrCaching: "Caché de SSR",
    deploymentEnvironmentVariables: "Despliegue: Variables de Entorno",
    updatingUiInProduction: "Actualizar la UI en Producción",
    environmentVariables: "Variables de entorno",
    telemetry: "Telemetría",
    progress: "Progreso",
    authentication: "Autenticación",
    multiTenancy: "multiinquilino",
    organizationsTeamsPermissions: "Organizaciones, equipos y permisos",
    administeredDeployments: "Despliegues administrados",
    securityDataScoping: "Seguridad y alcance de datos",
    sharingPrivacy: "Compartir y privacidad",
    trackingAnalytics: "Tracking y analítica",
    auditLog: "Registro de auditoría",
    doctorCodeChecks: "Doctor (verificaciones de código)",
    observability: "Observabilidad",
    recorder: "Grabador",
    observationalMemory: "Memoria observacional",
    ciEvalGate: "Puerta de evals en CI",
    usingYourAgentOverview: "Visión general",
    contextAwareness: "Contexto de pantalla",
    agentMentions: "Menciones al Agent",
    voiceInput: "Entrada de voz",
    dropInAgent: "Agent embebible",
    componentApi: "API de componentes",
    nativeChatUi: "UI de chat nativa",
    agentkit: "AgentKit",
    generativeUi: "Interfaz generativa",
    realTimeCollaboration: "Colaboración en tiempo real",
    agentResourcesOverview: "Descripción general de los recursos del agente",
    skills: "Habilidades",
    customAgentsTeams: "Agents y equipos personalizados",
    workspaceGovernance: "Gobernanza del workspace",
    recurringJobs: "Tareas recurrentes",
    automations: "Automatizaciones",
    compareFrameworks: "Comparar frameworks",
    dataPrograms: "Programas de datos",
    multiAppWorkspaces: "Workspaces multi-app",
    onboardingApiKeys: "Onboarding y claves API",
    messaging: "Mensajería (Slack, Email...)",
    messagingRecipes: "Recetas de mensajería",
    messagingInternals: "Arquitectura de mensajería",
    dispatch: "Dispatch",
    portal: "Portal",
    a2aProtocol: "Protocolo A2A",
    mcpClients: "Clientes MCP (añadir herramientas)",
    httpApi: "API HTTP (llamar acciones)",
    mcpServer: "Servidor MCP (exponer tu app)",
    externalAgents: "Agents externos (conectar un host)",
    externalAgentsCatalog: "Catálogo de agentes externos",
    mcpApps: "MCP Apps (UI integrada)",
    webMcp: "WebMCP (herramientas del navegador)",
    crossAppSso: "SSO entre apps",
    notifications: "Notificaciones",
    automationConnectors: "Conectores de flujo de trabajo",
    workspaceConnections: "Conexiones del workspace",
    creatingTemplates: "Crear plantillas",
    syncingTemplateChanges: "Sincronizar cambios de plantillas",
    writingAgentInstructions: "Escribir instrucciones de Agent",
    embeddingSdk: "SDK de incrustación",
    agentNativeCodeUi: "UI de código Agent-Native",
    harnessAgents: "Agentes con harness",
    adapters: "Adaptadores",
    cliAdapters: "Adaptadores CLI",
    processors: "Procesadores in-loop",
    durableResume: "Reanudación duradera",
    durableBackgroundRuns: "Ejecuciones en segundo plano duraderas",
    blueprintInstaller: "Instalador Blueprint",
    chat: "Chat",
    chatOverview: "Visión general",
    chatFeatures: "Funciones",
    chatAgent: "Hablar con el Agent",
    chatIntegrations: "Uso entre apps",
    chatDevelopers: "Guía para desarrolladores",
    calendar: "Calendario",
    calendarOverview: "Visión general",
    calendarAgent: "Hablar con el Agent",
    calendarFeatures: "Funciones",
    calendarIntegrations: "Uso entre apps",
    calendarDevelopers: "Guía para desarrolladores",
    content: "Contenido",
    contentOverview: "Visión general",
    contentEditing: "Escritura y organización",
    contentDatabases: "Colecciones y formularios",
    contentSync: "Archivos locales y sincronización",
    contentDevelopers: "Guía para desarrolladores",
    plans: "Plans",
    visualPlans: "Planes visuales",
    planReviewWorkflow: "Revisión y comentarios",
    planAutomations: "Eventos y automatizaciones",
    planLocalAndDesktop: "Archivos locales y escritorio",
    planDevelopers: "Guía para desarrolladores",
    appSkills: "Skills de la app",
    turnIntoApp: "Convertir en app",
    prVisualRecap: "Resumen visual de PR",
    planPluginMarketplace: "Plugin y marketplace de Plan",
    slides: "Diapositivas",
    slidesOverview: "Visión general",
    slidesFeatures: "Funciones",
    slidesAgent: "Hablar con el Agent",
    slidesIntegrations: "Uso entre apps",
    slidesDevelopers: "Guía para desarrolladores",
    analytics: "Analitica",
    analyticsOverview: "Visión general",
    analyticsDashboards: "Paneles y análisis",
    analyticsConnectors: "Conectar fuentes de datos",
    analyticsMonitoringAndSessions: "Monitorización y repetición de sesiones",
    analyticsDevelopers: "Guía para desarrolladores",
    mail: "Correo",
    mailOverview: "Visión general",
    mailAgent: "Hablar con el Agent",
    mailInbox: "Bandeja de entrada y automatizaciones",
    mailDraftsAndQueue: "Borradores y programación",
    mailDevelopers: "Guía para desarrolladores",
    clips: "Clips",
    clipsOverview: "Visión general",
    clipsFeatures: "Funciones",
    clipsAgent: "Hablar con el Agent",
    clipsIntegrations: "Uso entre apps",
    clipsDevelopers: "Guía para desarrolladores",
    clipsEmbed: "Insertar Clips",
    assets: "Recursos",
    assetsOverview: "Visión general",
    assetsGeneration: "Generar y refinar",
    assetsPresets: "Preajustes",
    assetsIntegrations: "Uso entre apps",
    assetsDevelopers: "Guía para desarrolladores",
    design: "Design",
    designOverview: "Visión general",
    designFeatures: "Funciones",
    designAgent: "Hablar con el Agent",
    designIntegrations: "Uso entre apps",
    designDevelopers: "Guía para desarrolladores",
    dispatchOverview: "Visión general",
    dispatchFeatures: "Funciones",
    dispatchAgent: "Hablar con el Agent",
    dispatchIntegrations: "Uso entre apps",
    dispatchDevelopers: "Guía para desarrolladores",
    dispatchReference: "Referencia de acciones y datos",
    forms: "Formularios",
    formsOverview: "Visión general",
    formsFeatures: "Funciones",
    formsAgent: "Hablar con el Agent",
    formsIntegrations: "Uso entre apps",
    docsComponents: "Docs Components",
    formsDevelopers: "Guía para desarrolladores",
    onThisPage: "En esta página",
    apps: "Apps",
    sections: "Secciones",
    sourcesAndGrading: "Fuentes y evaluación",
    license: "Licencia",
    credits: "Créditos",
    relatedGuides: "Guías relacionadas",
    appReview: "Reseña de {{app}}",
    relatedLinks: "Enlaces relacionados",
  },
  desktopHome: {
    title: "Apps que se {{word}} a cada persona.",
    word: "adaptan",
    intro:
      "Instala apps gratuitas y de código abierto, y cámbialas con tu propio agente de IA o con mods de la comunidad.",
    explore: "Explorar apps",
    heroVideo:
      "Agent-Native Desktop con Apps y mods abierto junto a un chat con el agente",
    frictionTitle: "Hazla tuya. Mantenla al día.",
    frictionBody:
      "Los agentes de IA pueden editar el código, pero la configuración, las compilaciones y las actualizaciones siguen siendo cosa tuya.",
    onYourOwn: "Por tu cuenta",
    withAgentNative: "Con Agent-Native",
    routeStart: "App de código abierto",
    routeEnd: "Tu app personalizada",
    clone: "Clonar",
    setUp: "Configurar",
    edit: "Editar",
    build: "Compilar",
    debug: "Depurar",
    rebuild: "Recompilar",
    update: "Actualizar",
    pick: "Elegir",
    prompt: "Pedir",
    use: "Usar",
    appsTitle:
      "Instala aplicaciones gratuitas que puedes personalizar sin límites.",
    appsBody:
      "Boceta un diseño, edita fotos, escribe código o navega por la web.",
    benchmarksBody:
      "¿No sabes cuál elegir? Aquí puedes evaluar y comparar apps de código abierto.",
    benchmarksLink: "Ver los benchmarks",
    subscriptionTitle: "Usa tu suscripción actual",
    subscriptionBody:
      "Usa tu plan de ChatGPT con Codex o el de Claude con Claude Code. Agent-Native también funciona con Antigravity, Muse Code, Grok Build, OpenCode y más.",
    changeTitle: "Pide un cambio a tu agente",
    changeBody:
      "Describe lo que quieres con tus propias palabras. Tu agente hace el cambio en la propia app.",
    changeVideo: "Un agente cambia {{app}} a partir de una petición en el chat",
    modsTitle: "Instala mods de la comunidad",
    modsBody:
      "Un mod es un cambio que alguien hizo y compartió. Consíguelo con un clic o comparte el tuyo.",
    browseMods: "Ver todos los mods",
    modVideo: "Se instala un mod de la comunidad en {{app}}",
    agentTitle: "Un agente para todas tus apps",
    agentBody: "Tu agente lee en una app y actúa en otra. Sin copiar ni pegar.",
    agentVideo: "Un agente lee en una app y actúa en otra",
    pauseFilm: "Pausar animación",
    playFilm: "Reproducir animación",
    endTitle: "Haz tuya cada app",
    endBody: "Porque no hay dos personas que usen una app de la misma forma.",
    source: "Agent-Native Desktop es {{link}}.",
    sourceLink: "gratuito y de código abierto",
  },
  speed: {
    timedApart:
      "{{app}} y {{original}} se cronometraron en pruebas distintas, así que sus notas de velocidad no se pueden comparar directamente.",
    stepsOnly:
      "Estos tiempos solo incluyen los pasos que se muestran. Las diferencias pequeñas pueden deberse a la actividad en segundo plano.",
    linkedTests:
      "{{shared}} participó en dos pruebas y lo usamos para poner a {{extra}} en la misma escala que la prueba con {{other}}. Esto supone que la diferencia entre {{extra}} y {{shared}} sería la misma en esas tareas.",
    separateTests:
      "{{shared}} aparece en dos comparaciones. Su nota proviene de la prueba con {{other}}. La nota de {{extra}} proviene de una prueba separada contra {{shared}}.",
    timedVersion:
      "Los tiempos de {{app}} corresponden a {{timed}}. No hemos cronometrado {{checked}}, la versión que cubre la mayor parte de esta página.",
    timedMacDocs:
      "Medimos la velocidad de {{app}} {{timed}} en un Mac. La mayoría de las demás comprobaciones de esta página proceden de su documentación de la versión {{checked}}.",
    lightroomClassicTimed:
      "Medimos la velocidad de Lightroom Classic, la aplicación de escritorio incluida en el mismo plan de Adobe. No medimos la aplicación Lightroom más reciente, porque abre la biblioteca de la cuenta con la que se ha iniciado sesión. La nota de velocidad de Lightroom Classic cuenta para la puntuación general de Lightroom.",
    lightroomClassicGrade:
      "darktable obtuvo una C, y Lightroom Classic, RawTherapee y LightCraft, una D. darktable fue el más rápido al aclarar las fotos, y Lightroom Classic, al exportarlas. Lightroom Classic fue el que más tardó en mostrar una carpeta nueva, RawTherapee el que más tardó en aclarar las fotos y LightCraft, con mucha diferencia, el que más tardó en exportarlas.",
    designAppsTimed:
      "Cronometramos FigCraft, OpenPencil y nuestro Agent-Native Design con dibujos sencillos inventados. Con tus archivos los resultados pueden ser distintos. FigCraft y Design se ejecutaron desde el Mac de pruebas, así que sus tiempos no incluyen cargar la aplicación.",
    taskAppsTimed:
      "Medimos los tiempos de Super Productivity y Vikunja en Chrome en el mismo Mac con 3000 tareas. Todoist limita cada proyecto a 300 tareas pendientes.",
    whiteboardAppsTimed:
      "Solo probamos tldraw y Excalidraw en nuestras propias páginas de prueba locales, con 3240 asientos por plano. AFFiNE no participó en esta prueba.",
    drawioTimed:
      "draw.io obtuvo una B, muy cerca de la A. Consiguió 89,9 puntos y la A empieza en 90. Al omitir una ronda cada vez, la puntuación varió entre 89,79 y 90,15. Está justo en el límite entre la B y la A. Evaluamos draw.io frente a Excalidraw con ocho planos de 3240 asientos cada uno. Ambos editores se ejecutaron en local y sin conexión. Lucidchart no participó en esta prueba. La A de Excalidraw procede de otra prueba con tldraw.",
    noteAudioCheck:
      "La A de Audacity no es segura. Estas notas proceden de Mac distintos del mismo modelo. Una comprobación de las tres apps en un solo Mac, el 31 de diciembre, dio a Audacity una B (89,0 frente a 92,8 aquí). Durante sus cinco rondas se estuvo ejecutando un reconocimiento de texto ajeno a la prueba, que ocupó de media cerca de un núcleo del procesador, con un efecto desconocido. Las notas publicadas no cambian.",
    noteHalfSizeRecordings:
      "En Final Cut Pro, Kdenlive, FilmCraft y Shotcut, las grabaciones a media escala pueden haber pasado por alto pequeños cambios al final de la apertura y los saltos, así que sus notas de velocidad pueden cambiar.",
    mailAppsTimed:
      "Nuestras notas de velocidad para MailCraft y Thunderbird comparan solo esas dos aplicaciones, en Linux, con 100,000 mensajes inventados. Cronometramos la aplicación de escritorio de MailCraft en Linux. Outlook no estaba en esa prueba.",
  },
  grades: {
    noScores: "Estas aplicaciones no tienen puntuación en esta comparación.",
    seeResults: "Ver los resultados de edición",
    notGradedWeighted:
      "Sin calificar: {{columns}}. Esta puntuación es una media ponderada de sus demás calificaciones.",
    app: "App",
    tableLabel: "Notas de cada app",
    about: "Sobre estas notas",
    notGraded: "Sin nota",
    howWeGrade: "Cómo ponemos las notas",
    price: "Precio",
    customization: "Personalización",
    levelFullSource: "Código fuente completo",
    levelExtensions: "Extensiones",
    levelSettings: "Ajustes",
    oneNoteImportUnavailable:
      "NoteCraft en Agent-Native no pudo importar archivos de OneNote.",
    noImport: "Solo apertura · sin importación",
    overallBreakdown: "Cómo se calcula la nota general de {{app}}",
    scoreBreakdown: "Cómo se calcula por ahora la puntuación de {{app}}",
    gradeWeight: "{{n}}% de la nota",
    scoreWeight: "{{n}}% de la puntuación",
    importChecks: "{{passed}} de {{total}} comprobaciones de importación",
    amplitudeImport:
      "PostHog importó los 10 eventos y los 5 usuarios y superó 248 comprobaciones de propiedades, pero en los 10 eventos mostró la versión del sistema operativo del importador en vez de la del visitante.",
    openingCount: "{{passed}} de {{total}} archivos · Solo apertura",
    otherFilesCount:
      "{{passed}} de {{total}} archivos distintos · Solo apertura",
    fileCount: "{{passed}} de {{total}} archivos",
    dueDateCount:
      "{{passed}} de {{total}} tareas conservaron la fecha de vencimiento correcta",
    folderCopyCount:
      "{{passed}} de {{total}} copias de carpetas coincidieron con las de Finder",
    folderZipCount:
      "{{passed}} de {{total}} copias de carpetas y tareas ZIP iguales a las del Finder",
    saveProjectCount:
      "{{passed}} de {{total}} proyectos, solo fidelidad de guardado",
    openFormatCount:
      "{{passed}} de {{total}} · solo apertura de archivos {{format}}",
    otherFormatCount:
      "{{passed}} de {{total}} archivos {{format}} distintos, solo apertura",
    themeColorCount: "{{passed}} de {{total}} temas, solo colores guardados",
    chatJsonCount: "{{passed}} de {{total}} chats, solo importación JSON",
    blankLineCount:
      "{{passed}} de {{total}} proyectos, solo guardado exacto de líneas en blanco",
    skillFileCount:
      "{{passed}} de {{total}} archivos de habilidades, solo apertura",
    markdownTextCount: "{{passed}} de {{total}} archivos Markdown, solo texto",
    markdownIndexCount:
      "{{passed}} de {{total}} archivos Markdown, solo indexación",
    separateFileTest:
      "Esta prueba separada no cuenta para la nota general ni para las clasificaciones.",
    quickTake: "Resumen rápido",
    bookmarkCount: "{{passed}} de {{total}} marcadores",
    importAfterEffectsHyperFrames:
      "HyperFrames no puede abrir proyectos de After Effects (.aep).",
    importPremiereProFilmCraft:
      "La edición web de FilmCraft no admite proyectos de Premiere Pro (.prproj).",
    importPremiereProKdenlive:
      "Kdenlive en Mac no admite abrir directamente archivos de proyecto de Premiere Pro (.prproj).",
    importPremiereProShotcut:
      "Esta aplicación no puede abrir proyectos de Premiere Pro.",
    importCapcutFilmCraft:
      "La edición web de FilmCraft no puede abrir proyectos de CapCut.",
    importCapcutKdenlive:
      "Kdenlive no puede abrir proyectos de CapCut como líneas de tiempo editables.",
    importCapcutShotcut: "Esta aplicación no puede abrir proyectos de CapCut.",
    importFinalCutProKdenlive:
      "Esta aplicación no puede abrir proyectos de Final Cut Pro.",
    importTldrawExcalidraw:
      "Esta aplicación no puede abrir archivos de tldraw.",
    importPowerpointOpenSlide:
      "Esta aplicación no puede abrir archivos de PowerPoint.",
    importOmnigraffleExcalidraw:
      "Esta aplicación no puede abrir archivos de OmniGraffle.",
    importOmnigraffleGraphvizOnline:
      "Esta aplicación no puede abrir archivos de OmniGraffle porque el editor espera texto DOT. Los dos archivos .graffle que probamos dieron un error de sintaxis.",
    importAbletonLiveopenDAW:
      "Esta aplicación no puede abrir Sets de Ableton Live.",
    importSubstance3dDesignerMaterialMaker:
      "Esta aplicación no puede abrir proyectos de Substance 3D Designer.",
    importAppleNotesMemos:
      "Memos no puede importar archivos Markdown de Apple Notes.",
    importGmailAgentNativeMail:
      "Agent-Native Mail no tiene forma de abrir archivos de correo (.eml o .mbox).",
    importTodoistSuperProductivity:
      "Super Productivity en Agent-Native no puede importar archivos CSV de Todoist ni abrir el importador de Todoist. La aplicación para Mac del fabricante importó nuestras tareas y mantuvo sus fechas.",
    importAmplitudeUmami:
      "Umami no tiene forma de importar eventos de Amplitude.",
    notYetGraded: "Aún sin nota",
    noLongerAvailable: "Ya no está disponible",
    doesNotApply: "No se aplica",
    native: "Formato nativo",
    nativeNote:
      "Es el formato propio de {{app}}, así que no hay nada que evaluar.",
    weightedOther:
      "{{app}}: la nota global es una media ponderada de las demás notas.",
    borderline: "en el límite",
    borderlineNote:
      "{{column}} ({{app}}): Esta nota está en el límite. La puntuación va de {{low}} a {{high}} con una ronda omitida.",
    roundOmitted: "con una ronda omitida",
    rangeTo: "a",
  },
  reviewMods: {
    further: "Personaliza aún más {{name}}",
    across: "Personaliza estas aplicaciones",
    agent:
      "Con Agent-Native puedes personalizar {{name}} pidiéndole cambios a tu agente o instalando mods de la comunidad.",
    prompt:
      "En Mods, elige **Make a mod** y dile a tu agente qué quieres cambiar y dónde debería aparecer.",
    more: "Más mods",
    filter: "Filtrar mods por aplicación",
    modsTitle: "Mods",
    seeAllMods: "Ver todos los mods",
    whatAreMods: "¿Qué son los mods?",
    modIntroTarget:
      "Describe qué quieres **añadir o cambiar** en {{name}} y Agent-Native creará un mod para ti. También puedes **instalar un mod de la comunidad** de la lista.",
    modIntroExisting:
      "**Añade funciones** con los mods de la comunidad en Agent-Native.",
    modIntroPaused: "Los mods se ejecutan en Agent-Native.",
    modIntroUnavailable:
      "Describe en Agent-Native qué **función quieres añadir a {{name}}**. Los siguientes mods aún no se pueden instalar.",
  },
  guideSections: {
    switchHeading: "¿Qué puedo llevarme de {{from}} a {{apps}}?",
    chartScale:
      "Cada gráfico tiene su propia escala, así que compara los números y no la altura de las barras. «Normalmente» es el valor central de las semanas o los meses en los que hubo alguno.",
    downloadMeasurements: "Descargar {{count}} mediciones (CSV)",
    publisherImage: "Imagen del desarrollador",
    appWithMod: "{{app}} con el mod {{mod}}",
    moreHighlightsOne:
      "{{count}} aspecto destacado más de los informes de usuarios",
    moreHighlightsOther:
      "{{count}} aspectos destacados más de los informes de usuarios",
    whatPeopleLike: "Lo que gusta",
    whatPeopleDislike: "Lo que no gusta",
    faqs: "Preguntas frecuentes",
    sourcePrefix: "Fuente: ",
    sourcesPrefix: "Fuentes: ",
    sourceLink: "fuente",
    performanceTitle: "Rendimiento",
    shorterBarsFaster: "Las barras más cortas son más rápidas",
    medianShorterBarsFaster:
      "Tiempo mediano · Las barras más cortas son más rápidas",
    howWeTimed: "Cómo medimos los tiempos",
    showAllTimings: "Mostrar todos los tiempos",
    hideTimings: "Ocultar tiempos",
    speedByTask: "Velocidad por tarea",
    roundOne: "{{count}} ronda",
    roundOther: "{{count}} rondas",
    activeDevelopment: "Desarrollo activo",
    howWeGradeDevelopment: "Cómo evaluamos el desarrollo",
    dataAndMethod: "Datos y metodología",
    moreTasks: "Más tareas",
    performanceComparison: "Comparación de rendimiento",
    methodology: "Metodología",
    testSetup: "Configuración de la prueba, código y resultados",
    testDetails: "Detalles de la prueba",
    updatedMonth: "Última actualización: {{month}}",
    excelSample:
      "Calificado sobre 20 libros publicados por otras personas. Dos de los 20 son archivos de ejemplo que una biblioteca de software mantiene para sus propias pruebas.",
    univerExcel:
      "La edición gratuita no puede abrir ni guardar archivos de Excel. Su fabricante vende eso como parte de la versión de pago, y no encontramos ninguna forma de hacerlo en los menús de la aplicación.",
    univerSheets:
      "La edición gratuita no puede abrir ni guardar archivos de Excel, incluidos los que descargas de Google Sheets. Su fabricante vende eso como parte de la versión de pago, y no encontramos ninguna forma de hacerlo en los menús de la aplicación.",
    sheetsSample:
      "La calificación cubre abrir libros de Excel con el contenido correcto. No cubre gráficos, imágenes, colores ni guardar los cambios de vuelta en Google Sheets.",
    developmentRule:
      "Apps de código abierto: miramos el código fusionado en las últimas 26 semanas, o desde que empezó la app si es más reciente. El 60 % de la nota es cuánto trabajo real llegó: pull requests fusionadas y cambios directos, cada uno contado una vez. El 40 % es en cuántas semanas hubo alguno. No cuentan los bots, los archivos generados, las traducciones ni los retoques mínimos. Apps de código cerrado: contamos las mejoras reales que el fabricante anunció de diciembre de 2025 a noviembre de 2026. El 60 % de la nota es cuántas hubo, con la puntuación máxima a partir de 12. El 40 % es en cuántos meses hubo alguna, con la máxima a partir de seis. Un mes solo con correcciones documentadas cuenta la mitad.",
    developmentLimits:
      "En las apps de código abierto, un cambio de 100 líneas de código o más cuenta como uno, y uno de 10 a 99 líneas como medio. Una semana cuenta como máximo 20. En las de código cerrado, una sola actualización anual sin nada más no puede pasar de C. Una app que ha cerrado o no ha publicado nada recibe una F. Una app que aún no hemos terminado de contar conserva su nota anterior.",
  },
  gradePreview: {
    takeaway: {
      weekAll: "El código cambia todas las semanas.",
      weekNew: "El código ha cambiado todas las semanas desde que empezó.",
      weekAlmost: "El código cambia casi todas las semanas.",
      weekMost: "El código cambia la mayoría de las semanas.",
      weekHalf: "El código cambia en torno a la mitad de las semanas.",
      weekRare: "El código solo cambia de vez en cuando.",
      weekFew: "El código solo cambió en {{busy}} de {{total}} semanas.",
      weekNone: "No hubo cambios contados en estas {{total}} semanas.",
      monthAll:
        "Hubo mejoras todos los meses, normalmente unas {{usual}} al mes.",
      monthAllLeast:
        "Hubo mejoras todos los meses, normalmente {{usual}} o más al mes.",
      monthEvery: "Hubo mejoras todos los meses.",
      monthSome:
        "Hubo mejoras en {{busy}} de {{total}} meses, normalmente unas {{usual}} en cada uno.",
      monthSomeLeast:
        "Hubo mejoras en al menos {{busy}} de {{total}} meses, normalmente {{usual}} o más en cada uno.",
      monthFew: "Solo hubo mejoras en {{busy}} de {{total}} meses.",
      monthLeast: "Hubo mejoras en al menos {{busy}} de {{total}} meses.",
      monthGaps:
        "Encontramos {{found}} mejoras en {{busy}} de {{total}} meses. No pudimos consultar {{unread}} meses, así que puede haber más mejoras.",
      monthFixes: "Solo salieron correcciones, sin mejoras.",
      monthNone: "No se anunciaron mejoras en estos {{total}} meses.",
      monthUnread: "No encontramos mejoras en los meses que pudimos consultar.",
    },
    week: "Cambios contados por semana",
    month: "Mejoras anunciadas por mes",
    weekScale: "Barra más alta: {{count}} por semana",
    monthScale: "Barra más alta: {{count}} por mes",
    changes: "Cambios contados",
    improvements: "Mejoras",
    notRead: "No pudimos consultar este mes",
    notReadKey: "Meses que no pudimos consultar",
    unread: "{{date}}: no pudimos consultar este mes",
    activity: {
      fromChangeLog:
        "draw.io publica cada versión como un único cambio de código, así que contamos las mejoras de su registro de cambios.",
      shipsVsCode:
        "Esta app distribuye el editor de código abierto VS Code de Microsoft, así que contamos el trabajo hecho allí.",
      fromNotes:
        "ONLYOFFICE publica su código por lotes, así que contamos las mejoras de sus notas de versión.",
      pullRequests:
        "Pull requests fusionadas en las mismas semanas: {{merged}}. Abiertas: {{opened}}.",
      newApp:
        "Esta app tiene menos de 26 semanas, así que contamos cada semana completa desde que empezó.",
      fixMonths: "Meses solo con correcciones: {{months}}.",
      open: "Cambios contados: {{changes}}. Semanas con al menos uno: {{busy}} de {{weeks}}.",
      closed:
        "Mejoras anunciadas de diciembre de 2025 a noviembre de 2026: {{count}}. Meses con alguna: {{months}}.",
      closedAtLeast:
        "Mejoras anunciadas de diciembre de 2025 a noviembre de 2026: al menos {{count}}. Meses con alguna: al menos {{months}}.",
      fixOnly:
        "De diciembre de 2025 a noviembre de 2026 solo salieron correcciones.",
      ended: "Cerró el {{date}}.",
      nothing: "No salió nada de diciembre de 2025 a noviembre de 2026.",
      kept: "Aún no hemos terminado de contar su trabajo reciente, así que conserva su nota anterior.",
      uncounted: "Aún no hemos contado el trabajo reciente de {{app}}.",
    },
    weekOf: "Semana del {{date}}. Cambios contados: {{count}}",
    inMonth: "{{date}}. Mejoras: {{count}}",
    similarScores:
      "Cifras muy distintas pueden dar puntuaciones parecidas. A partir de cierta cantidad, más cambios o mejoras no suman nada, y también cuenta el trabajo constante.",
    weeklyChanges: "Cambios contados por semana, del {{from}} al {{to}}.",
    can: "Qué puede hacer {{app}}",
    half: "El soporte parcial o un mod cuentan como medio.",
    share:
      "Una valoración necesita 3 informes de primera mano. Menos de 10 es una muestra pequeña. Los informes mixtos cuentan como medio.",
    noFeatures:
      "No hemos comprobado suficientes funciones de {{app}} para valorarlas.",
    noFiles: "{{app}} no tiene valoración de archivos.",
    untested:
      "Comparamos las demás con {{app}}. No hemos probado las copias que guarda, así que no tiene una valoración propia.",
    tested: "Lo hemos probado con archivos {{format}}.",
    noTimes: "{{app}} no tiene valoración de velocidad.",
    separateTimes:
      "La valoración de velocidad de {{app}} procede de una prueba independiente.",
    separateWith:
      "{{app}} se midió en una prueba independiente con {{others}}.",
    times: "Cuánto tardó cada tarea",
    faster: "Cuanto más bajo, más rápido.",
    fewReports: "Una valoración necesita 3 informes.",
    reports: "Qué dice la gente sobre {{app}}",
    gone: "{{app}} ya no está disponible, así que no tiene puntuación general.",
    goFeatures: "Ver la tabla de funciones",
    goCompatibility: "Ver las pruebas de archivos",
    goPerformance: "Ver las pruebas de velocidad",
    goDevelopment: "Ver el desarrollo activo",
    goFeedback: "Ver qué dice la gente",
    fileTestPhotoshop:
      "{{passed}} de {{total}} plantillas publicadas se veían bien en la aplicación y también en Photoshop después de guardarlas.",
    fileTestVsCode:
      "{{passed}} de {{total}} extensiones que buscamos estaban disponibles.",
    importChecksSentence:
      "{{passed}} de {{total}} comprobaciones de importación.",
    openingOnlySentence: "{{passed}} de {{total}} archivos, solo al abrirlos.",
    fileSampleNote:
      "Una valoración necesita 10 archivos con resultados claros. Las muestras pequeñas son menos fiables.",
    reportPositive: "positivo",
    reportMixed: "mixto",
    reportNegative: "negativo",
    feedbackShare: "{{total}} informes ({{pct}}% positivo)",
    feedbackOneReport: "1 informe",
    feedbackNoReports: "Aún no hay informes públicos",
    borderlineRange:
      "Esta valoración es límite. La puntuación va de {{low}} a {{high}} sin contar una ronda.",
    partlyTested: "{{done}} % evaluado.",
    theGood: "Lo bueno",
    theBad: "Lo malo",
  },
  col: {
    overall: "General",
    features: "Funciones",
    compatibility: "Compatibilidad",
    performance: "Rendimiento",
    userFeedback: "Opiniones de los usuarios",
    development: "Desarrollo",
    rawSupport: "Compatibilidad con RAW",
  },
  status: {
    notTested: "Sin probar",
    notGraded: "Sin nota",
    notCompared: "Sin comparar",
    cantTestYet: "Aún no se puede probar",
    tooFewReports: "Muy pocas publicaciones",
    notEnoughReviews: "Aún no hay suficientes reseñas",
    new: "Nuevo",
    noDatedReleases: "Sin lanzamientos con fecha",
    couldntCheck: "No se pudo comprobar",
    doesNotApply: "No se aplica",
    noLongerAvailable: "Ya no está disponible",
  },
  section: {
    interface: "Las apps",
    recommendation: "¿Deberías cambiarte?",
    questions: "Preguntas frecuentes",
    matrix: "Funciones",
    fileCompatibility: "Compatibilidad",
    performance: "Rendimiento",
    workflows: "¿Qué tal es en la práctica?",
    prices: "Precio",
    reports: "Opiniones de los usuarios",
    development: "Desarrollo",
    customization: "Personalización",
    editorMods: "Mods",
    mods: "Mods",
    scoring: "Cómo ponemos las notas",
  },
  prices: {
    heading: "¿Cuánto cuesta?",
    free: "Gratis",
    freeTier: "Plan gratis",
    freeNonCommercial: "Gratis para uso no comercial",
    freeAppHosted: "App gratis con 10 GB alojados gratis",
    freeAppAi: "App gratis, la IA puede costar extra",
    freeServerExtra: "Software gratis, servidor aparte",
    includedWithMac: "Incluido con Mac",
    unavailable: "No disponible",
    perMonth: "{{price}} al mes",
    perYear: "{{price}} al año",
    once: "{{price}} una sola vez",
  },
  features: {
    gradedCount:
      "La nota se basa en {{core}} funciones principales. Las otras {{extra}} se muestran solo como referencia.",
    showAllFeatures: "Mostrar todas las {{count}} funciones",
    showAllTasks: "Mostrar todas las {{count}} tareas",
    heading: "Comparativa de funciones",
    feature: "Función",
    supported: "Compatible",
    partial: "Parcial",
    unavailable: "No disponible",
    unverified: "Sin verificar",
    withMod: "Con mod",
    showSummary: "Mostrar resumen",
    seeFullReport: "Ver todas las funciones",
    permalink: "Enlace a esta función",
    scroll: "Desliza la tabla para ver todas las apps.",
    method: "Cómo comprobamos qué funciones hay",
    diagramTests: "Resultados de la biblioteca de diagramas",
    handsOn: "Prueba práctica",
    source: "Fuente",
    mod: "Mod",
    additionalHeading: "Funciones adicionales",
    showFirstFeatures: "Mostrar las primeras {{limit}} funciones",
    showFirstTasks: "Mostrar las primeras {{limit}} tareas",
  },
  psdFidelity: {
    seeAll: "Ver todos los {{summary}}",
    resultFiles: "{{count}} archivos y resultados",
    viewSourceFile: "Ver archivo original",
    sample: "Elige un archivo de muestra",
    psdHeading: "Compatibilidad con PSD",
    exampleScope:
      "Compara el color de las nubes de polvo en este ejemplo aparte, una foto por capas de la nebulosa Omega.",
    omegaName: "Nebulosa Omega",
    omegaSourceLabel: "Descargar el proyecto del Hubble",
    omegaResultText:
      "Ocultar el ajuste de la exposición roja volvió azules las nubes de polvo cálidas en ambos editores.",
    omegaOriginal: "Original",
    omegaPhotoCraftMac: "PhotoCraft para Mac",
    templateMethod:
      "Las plantillas son archivos gratuitos de Photoshop de dos sitios de diseño. Las apps eran la edición web de PhotoCraft 0.24.6 y Compositor 1.9.5. Comparamos cómo se veía cada plantilla en la app y en Photoshop. Luego hicimos una edición en la app, guardamos un PSD y lo comparamos en Photoshop con la misma edición hecha allí. Un script comprobó que cada edición estuviera presente. Dos revisores de IA compararon las imágenes sin saber qué app las había creado. Cuando no coincidían, un tercero decidía. Habíamos previsto 20 plantillas, pero solo 19 superaron nuestras comprobaciones. Una descarga era mayor que nuestro límite habitual de 100 MB. Después de que otras quedaran descartadas, subimos el límite a 250 MB para incluirla. Principales problemas en las plantillas que fallaron en PhotoCraft: textura, brillo o sombreado ausente o más plano al abrir el archivo (3). En las tres, la copia guardada se veía bien en Photoshop. Principales problemas en las plantillas que fallaron en Compositor: textura, luz o sombreado ausente o más plano (7) y colores claramente distintos (2).",
    gradeLabel:
      "PhotoCraft superó 17 de los 22 archivos aptos para la comparación. Compositor superó nueve. Cinco de esos nueve volvieron menos editables: se perdió un ajuste de color, o los Smart Objects, formas o capas de relleno pasaron a ser píxeles simples. Estos {{total}} archivos de muestra pequeños no cuentan para la nota.",
    soloGrade:
      "Estos {{total}} archivos de muestra pequeños no cuentan para una nota. Los cambios de tono y saturación aún pueden verse distintos en Photoshop.",
    soloHandoff:
      "Los 26 archivos PSD de PhotoCraft se volvieron a abrir en Photoshop con sus capas. El único cambio fue una capa vacía, así que estos resultados no cubren cambios en máscaras, texto o filtros.",
    handoff: "Cómo se comparan las dos apps para Mac",
    existing:
      "Los 26 archivos guardados en PhotoCraft se volvieron a abrir en Photoshop. El único cambio fue una capa vacía. Los motivos y los ajustes de Tono/Saturación aún podían alterar los colores.",
    breakdown: "Diferencias de color en {{total}} archivos PSD",
    uncounted:
      "Estos resultados no cubren imágenes de 32-bit ni mesas de trabajo.",
    identical: "Idéntico",
    accepted: "Diferencias pequeñas",
    outside: "Diferencias mayores",
    psdGrade: "PhotoCraft · Diferencia máxima",
    compositorPsdGrade: "Compositor · Diferencia máxima",
    pass: "Aprobado",
    fail: "Fallido",
    unscored: "Sin comparar",
    rejected: "Rechazado",
    exact: "Exacto",
    sizeDiffers: "El tamaño difiere",
    bitDepth: "{{depth}}-bit",
    gradeMethod: "Cómo comprobamos estos archivos",
    compareCode: "Código de comparación de píxeles",
    comparison:
      "Un PSD puede verse bien y aun así ser más difícil de editar. Para aprobar, la imagen tenía que verse bien en ambos editores y conservar una capa añadida al volver a Photoshop.",
    compositor:
      "Compositor no pudo abrir los tres archivos de 32-bit. Avisó de la mayoría de los cambios, omitió las capas de Brillo/Contraste, Exposición, Invertir y Umbral, y no mostró ningún efecto visible para Curvas.",
    posterScope:
      "En ejemplos aparte, Compositor 2.1.1 cambió los colores de la nebulosa y recortó el nombre de la ciudad, mientras que la versión 1.9.5 convirtió el titular de un póster en píxeles al exportar. Usamos la app de PhotoCraft para Mac en las comparaciones del nombre de la ciudad, la máscara, el recorte y el pincel.",
    sampleScope:
      "Cada una de las 26 muestras de código abierto aísla una función, así que estos resultados no nos dicen cómo se abren proyectos grandes. Nuestro único cambio en PhotoCraft 0.24.6 o Compositor 2.1.1 para Mac fue una capa vacía, por lo que no probamos cambios en máscaras, texto o filtros.",
    exclusions:
      "Tres archivos de 32-bit necesitaban una comparación de color distinta, y una mesa de trabajo se exportó con tamaños diferentes. Excluimos esos cuatro.",
    photoshopMisses:
      "En la prueba original de PhotoCraft, aproximadamente un píxel de cada diez superó el límite en motivos y Tono/Saturación. Los otros tres fallos afectaron a máscaras, recorte y modos de fusión. Al volver a probar el archivo de Tono/Saturación en Agent-Native Desktop 0.2.2541, la proporción de píxeles con más de ocho niveles de diferencia respecto a la imagen guardada por Photoshop bajó del 10,25 % al 2,33 %. Los colores de la izquierda seguían difiriendo.",
    omegaResult:
      "Con el ajuste de exposición roja oculto, las exportaciones de la nebulosa Omega desde Photoshop y PhotoCraft en Mac difirieron como máximo en seis niveles por canal de color.",
    thresholdKey:
      "El número bajo Aprobado o Fallido muestra la mayor diferencia de color, ya sea en la app o de vuelta en Photoshop tras guardar. Estas muestras son independientes del diseño de arriba.",
    psdMethod:
      "Comparamos los valores rojo, verde y azul de cada píxel en una escala de 0 a 255. Los porcentajes de abajo muestran qué parte de la exportación de PhotoCraft difirió en más de ocho niveles en cualquier canal.",
    compositorCopies:
      "Compositor 2.1.1 abrió 23 de esos mismos 26 archivos, omitiendo las capas de Brillo/Contraste, Exposición, Invertir y Umbral y sin mostrar efecto para Curvas. No guardamos copias que ya se veían mal.",
    psdFile: "PSD original",
    threshold: "PhotoCraft · Área fuera de tolerancia",
    whatWeChecked: "Qué comprobamos",
    switchHeading: "¿Qué puedo traer conmigo de Photoshop a {{apps}}?",
    switchOr: "{{a}} o {{b}}",
    switchBring: "Lo que traes",
    switchLead:
      "**Comprueba primero las sombras, la textura y el brillo.** Ni PhotoCraft ni Compositor reproduce todos los efectos de Photoshop.",
    switchRowTemplates: "Plantillas de Photoshop",
    switchLookedRight: "{{passed}} de {{total}} se veían bien",
    switchRowLayer: "Mover u ocultar una capa en ellas",
    switchKeptEditable: "Conservado, aún editable",
    switchKeptLessEditable: "Conservado, pero menos editable",
    switchRow32Bit: "Archivos PSD de 32-bit",
    switchOpenedSmall: "Abrió nuestro archivo de prueba pequeño",
    switchDidntOpen: "No se abrió",
    switchNoteWebSamples:
      "**La mayoría de los colores coinciden o se acercan.** Algunos de nuestros archivos de muestra pequeños se veían claramente distintos, así que comprueba cualquier color en el que no puedas permitirte fallar. ",
    switchNoteResultsLink: "Resultados",
    switchNoteBackInPs:
      "**Un archivo puede verse distinto en PhotoCraft y aun así verse bien de vuelta en Photoshop.** Comprueba allí tus propios cambios antes de devolver un archivo. ",
    switchNoteBackInPsLink: "Archivos de vuelta en Photoshop",
    photoshopVerdict:
      "**Elige PhotoCraft si buscas capas y atajos familiares.** Puedes devolver un PSD con capas para revisiones, pero revísalo primero en Photoshop.\n\nElige Compositor para ediciones rápidas en Mac si prefieres un espacio de trabajo más sencillo y sueles entregar una imagen terminada. Elige GIMP para filtros y scripts.\n\nQuédate con Photoshop cuando un cliente necesite que cada parte de un PSD siga siendo editable o tu equipo dependa de complementos, acciones o maquetas reutilizables con Smart Objects.",
    furtherReading: "Lecturas adicionales",
    viewSources: "Ver fuentes",
    hideSources: "Ocultar fuentes",
    voiceLabel: "Una maqueta de tarjeta de visita en ambos editores",
    voiceBody:
      "En la prueba de Polygonus, Photoshop CC 2015 seguía pudiendo editar el texto y los Smart Objects después de que PhotoCraft guardara el archivo. Editar el texto dentro de PhotoCraft 0.23.1 restableció su estilo.",
    source0: "Pruebas de compatibilidad PSD de PhotoCraft",
    source1: "Carencia de complementos y formatos de PhotoCraft",
    source2: "Prueba de reapertura en Photoshop con PhotoCraft 0.15.1",
    source3: "Guía de Adobe sobre Smart Objects",
    source4: "Procesamiento por lotes en Photoshop",
    source5: "Planes y precios de Adobe",
  },
} satisfies PluralLocaleMessages;

export default esES;
