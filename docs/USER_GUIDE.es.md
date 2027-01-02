# Usar Games Database

[English](USER_GUIDE.md) · [Instalación](GETTING_STARTED.es.md)

## Cuenta y primeros pasos

El perfil contiene apariencia, herramientas de datos, administración y guía.
Los administradores también ven Usuarios. Cada cuenta tiene juegos, catálogos,
playlists y preferencias propios.

La guía puede mostrarse a usuarios nuevos. Elige tu biblioteca o acepta seis
ejemplos ficticios. Puedes pausar, reanudar o empezar de nuevo desde el perfil.
El progreso de guía registra capítulos, no completado de juegos.

Los ejemplos se identifican en Biblioteca y ficha, y cuentan como registros hasta
conservarlos o borrarlos. **Gestionar datos de ejemplo** revisa el lote actual.
Se conservan por defecto los editados; borrarlos también requiere aceptación.
Las playlists con otros juegos sobreviven y otro cambio exige una nueva revisión.
Conservar convierte los ejemplos en registros ordinarios sin borrar datos.

## Añadir y editar

1. Usa **Añadir juego**. Indica título y estado; los demás metadatos son opcionales.
2. Abre imagen o título para ver la ficha.
3. **Editar ficha** tiene cuatro pestañas:
   - **Tu partida:** estado, acompañantes, fechas, tiempo manual, notas y completado/favorito.
   - **Juego:** título, plataforma, salida, nota personal, crítica y duraciones.
   - **Imágenes:** Logo/Hero/Cover, previews, Steam App ID y tienda.
   - **Estudio:** desarrolladora/estudio.
4. **Guardar cambios** envía campos cambiados; **Cancelar** descarta el borrador.

El App ID vinculado comienza bloqueado. Desbloquéalo para cambiarlo. Consultar
imágenes afecta solo al rol del borrador y no sincroniza al jugador. Un fallo
conserva la URL anterior. Las imágenes se ven antes de guardar.

El modal compacto **Añadir Juego** empieza solo con título e icono Steam al lado.
El icono activa la búsqueda de ese título (gris desactivado, a color activado);
elegir un resultado lo vincula. Sin elegirlo se añade el título manualmente.
La flecha despliega plataforma, estado y preferencia de precio; plegarla conserva
esos ajustes. **Añadir otra fila** crea un lote sin repetir formularios abiertos
ni descartar otro título escrito. Ante un fallo parcial, las filas
guardadas siguen marcadas y solo se reintentan las pendientes. Si fallan los
ajustes posteriores a una importación Steam, no se vuelve a importar. Las altas
manuales llevan un UUID propio para no duplicar el mismo registro al reintentar.
Cerrar/reabrir conserva este borrador en memoria; recargar la página no.
Al abrir se enfoca el título. Steam activado **y** desactivado se recuerda por cuenta
para nuevas filas y al volver a montar la interfaz; solo se guarda un booleano.
La casilla final **Intentar rellenar información tras importar** empieza desmarcada
en cada lote nuevo. Si se marca, aplica propuestas fiables de vacíos tras confirmar
recibos nuevos/vinculados y sus ajustes, sin repetir altas/importaciones si falla información.

## Rellenar información automáticamente

Abre **Opciones del juego** (tres puntos) y **Rellenar información automáticamente**.

1. La búsqueda empieza sola y dice qué juego ha encontrado. Si no es el tuyo, usa
   **No es este**: elige otro o busca con otro título. Tu ficha conserva su nombre.
2. **Falta en tu ficha** ya viene marcado. **Distinto de lo que tienes**, no: marca solo
   lo que quieras sustituir, o elige arriba **Reemplazar también** para marcarlo todo.
3. Las imágenes llegan un poco después; puedes guardar sin esperarlas. Elige las que te gusten. La que ya tienes se queda si no escoges otra.
4. **Guardar** escribe solo lo marcado.

Primero va Steam, después Wikidata para lo que falte y Deku Deals para horas y nota. No
cambia tu nota, comentarios, estado, tiempo, progreso ni App ID. Las horas son las cifras
HLTB que publica Deku Deals, no tu tiempo jugado; solo se envía el título. Si una fuente no
encuentra nada o no responde, tu campo se queda como estaba.

La nota es el Metacritic de Steam o el de la plataforma de tu copia, desde Wikipedia. Si no
hay ninguno, el Metacritic/OpenCritic que atribuye Deku Deals. Se
guarda su proveedor real y la revisión avisa si puede ser de otra plataforma.

Para varios juegos, selecciónalos y usa **Autorrellenar** con rayo. Rellena vacíos;
**Reemplazar** al lado exige otra confirmación y no ejecuta la consulta por sí solo.
El progreso mantiene los IDs exactos y resultados por juego. **Reintentar información
pendiente** nunca repite altas/importaciones. Véase [Revisión y autorrellenado por
lotes](METADATA_AUTOFILL.es.md) para ámbito, ambigüedad, guardados protegidos,
cancelación y refresco seguro de un rol de imagen.

## Búsqueda, filtros y layouts

- **Ctrl/Cmd+K** busca juegos, playlists, carpetas y secciones desde el header.
- La búsqueda de Biblioteca es independiente y por nombre; `/` la enfoca.
- La búsqueda avanzada admite frases literales, cualquiera/todas, exclusiones y
  sensibilidad a mayúsculas/acentos independiente.
- **Filtros** abre un borrador. **Ver juegos** cambia la consulta; cerrar la conserva.
  **Restablecer** reinicia criterios y aún requiere Ver juegos. El indicador cuenta
  criterios aplicados, no ediciones pendientes, orden ni paginación.
  El tamaño de página está justo antes de Favoritos y Completados/100% debajo, sin
  abrir Más filtros. Siguen formando parte del mismo borrador cancelable.
- Cambia entre **Covers**, **Cards** y **Row**. Cards usa cuatro columnas por defecto
  si hay anchura y conserva una elección explícita de tres. Esta preferencia se aplica inmediatamente.
  Row ampliado añade columnas. Nota y Crítica usan /100; Score calculado /10.
- Arriba están tus playlists fijadas o las últimas que abriste y **Filtrar por playlist**,
  con un buscador para encontrar cualquiera. Al elegir una ves sus juegos aquí mismo, y puedes
  seguir buscando, filtrando y ordenando; **Toda la biblioteca** vuelve a lo que tenías. En
  Playlists también está **Ver en la biblioteca**.

Si importas una copia antigua con vistas guardadas, cada una se convierte en una
playlist automática.

El favorito activo siempre se ve; el inactivo aparece al pasar el puntero, enfocar
o usar touch. En modo selección se pulsa toda la tarjeta/fila o se usa su checkbox
con teclado, sin abrir ficha ni metadatos. La barra reúne Autorrellenar/Reemplazar,
Editar y refresco independiente de un rol; desborda acciones cuando no caben.
**Editar** cambia a la vez estado, estado jugado, fechas, nota, completado manual, favorito,
con quién juegas, plataforma, dónde es más barato, desarrollador y lanzamiento. Lo que dejas en
«Sin cambios» no se toca; **Vaciar** borra ese dato en todos y **Deshacer** lo deja como estaba.
En «Jugar con» eliges si añadir, sustituir o quitar. Cada juego lo apunta en su historial.
Revisa el ámbito antes de borrar. Cambiar página/consulta limpia selección y permiso
de reemplazo. Refrescar imágenes no vacía URLs primero ni sincroniza jugadores.

## Playlists, carpetas, estanterías y Focus

Las manuales guardan los juegos y el orden que eliges. Las automáticas se llenan solas:
añade condiciones y entra el juego que las cumpla **todas**. Con **O que cumplan otra cosa**
creas otro bloque, y basta con cumplir uno entero. Quitar de una playlist no elimina el juego.

Si añades a una automática un juego que no cumple, la ventana dice qué le falta. Puedes
**Añadirlo igualmente**, que lo deja dentro sin cambiar el juego, o cambiar su estado cuando
eso baste.

**Seleccionar**, dentro de una playlist, elige varios juegos: autocompletarlos (lo que guarda
aparece solo), editarlos, refrescar imágenes, añadirlos a otra playlist o quitarlos de esta.
**Añadir a playlist** está también en la selección de la Biblioteca, y **Crear playlist** hace
una con los juegos de un año o mes de Steam Replay, o de un año en Estadísticas.

El menú ⋯ de cada playlist, en la lista y en su página, reúne fijar, editar, duplicar,
mover a carpeta, exportar y eliminar. La lista lateral se busca y se ordena a tu manera,
por nombre, por cambio o por uso; arriba quedan las fijadas y las abiertas hace poco.
**Mover y ordenar varias** está en el ⋯ junto a **Nueva playlist**. Los menús y tiradores
de los juegos cambian su orden; vuelve antes a Orden de la lista.
Las carpetas organizan playlists mediante drag/drop o controles Mover. Borrar
una carpeta desagrupa las listas. Estanterías presenta las manuales y sus juegos,
no otro catálogo.

Focus es una cola manual pequeña, normalmente cuatro huecos. Añade/gestiona
desde ficha o página Focus. Ordenar/quitar/elegir es explícito. Cambiar destacado
no cambia el orden ni el estado.
Focus dibuja su lista manual cargada y validada de forma independiente, no la
playlist global de otra pantalla. Las identidades de lista/juego inválidas muestran
un error reintentable en vez de otro juego.

## Inicio y recomendaciones

**Personalizar** añade/oculta/ordena filas de playlists, filtros,
Jugando/estadísticas o recomendaciones. **Guardar fila** actualiza el borrador;
**Guardar inicio** conserva la composición. Quitar fila no borra su origen.
**Ver todos** abre el origen completo, independientemente de la preview.

Jugando ahora sigue el rol Jugando. La lista lateral destaca juegos; abrir ficha
es otra acción. El destacado visible cambia cada 20 segundos y su pausa discreta
permite parar/reanudar. Interactuar, movimiento reducido, pestañas ocultas, salir
de pantalla y diálogos evitan cambios inoportunos. No sincroniza datos ni cambia
el orden de playlists. Recomendaciones usa estados normales, no especiales, por defecto.
Los incluidos definen el conjunto y las exclusiones ganan. Todos comparten
**00:00 UTC**, pero solo ven su colección. Una selección pequeña puede repetir
juegos; el orden rota cada día.

El dado está en perfil y header de escritorio. Elige **Toda la biblioteca** o
**Juegos mostrados**: solo los IDs de la página actual, no todas las coincidencias
de sus filtros. Biblioteca y playlists registran ese ámbito; la preview mixta de
Inicio no inventa uno. Un conjunto obsoleto/ajeno falla sin ampliarse.
Elegir no cambia estado ni inicia sincronización.

## Progreso, Replays y estadísticas

El tiempo manual positivo sustituye a Steam salvo al activar **Sumar tiempo manual
a Steam**. Cero/vacío recupera Steam automático. Un Steam desconocido sigue siendo
desconocido, no un cero inventado. El límite manual es 600.000 minutos (10.000 horas).
Historia/completista son estimaciones en horas, no porcentajes ni Steam playtime.

Replays guarda tipo, fechas, nota y comentarios propios. Historial registra cambios,
no sesiones. Estadísticas usa toda la colección, fechas y logros guardados.
GOTY es una elección explícita de un juego fechado elegible, no la mayor nota automática.

Completado incluye marca manual, conservado o conjuntos. 100% estricto exige todos
los logros públicos actuales de juego/DLC, excluyendo contenido archivado. En
no-Steam se conserva la declaración manual. Una duración no establece completado.

**Steam Replay**, en Estadísticas, guarda el resumen que Steam publica cada diciembre: horas
por mes y por juego, logros, racha y dónde jugaste. Pulsa **Traer mis Replays**. Steam solo da
los años que compartes como públicos; los que faltan llevan un enlace para abrirlos y
compartirlos. Un año guardado se conserva aunque Steam deje de darlo. En la lista puedes abrir los
juegos que tienes, ver solo los que no están en GDB y añadirlos. La pestaña Steam de cada juego
enseña sus horas, sesiones y meses de cada año guardado.

## Steam y herramientas de datos

**Deseados** está en la barra principal cuando la cuenta tiene Steam vinculado. En los tres
puntos de cada juego:

- **Marcar como…** cambia la recomendación a mano. Se mantiene hasta que baja el precio en
  Steam, la clave baja un 5 % o más, o cambia la disponibilidad de una fuente. **Automático** la
  devuelve al cálculo.
- **Ya lo tengo** lo quita de la lista aunque Steam lo siga dando como deseado. Los juegos de
  tu biblioteca de Steam se quitan solos al actualizar. El menú de la lista permite verlos.

**Seleccionar juegos** (el botón de la casilla) sirve para varios a la vez: **Añadir a GDB** añade
los que no tienes y los deja marcados, y **Editar** cambia juntos los que ya están en GDB.


Vincula Steam y sincroniza jugadores solo cuando quieras. El lote inicia un job
explícito; recuperar progreso no lo repite. Reiniciar API pierde estado temporal,
no juegos ya guardados.

El tiempo Steam y última sincronización aparecen encima de los conjuntos de logros,
separando juego base y DLC. **Jugar en Steam** usa `steam://rungameid/<id>` validado
y requiere un cliente compatible instalado. Abrir la ficha no sigue el enlace.

**Buscar fechas en Steam** abre la misma revisión de Administración → Steam. No se
selecciona nada automáticamente: elige Inicio y Fin por separado, revisa origen/zona
horaria y pulsa **Guardar fechas seleccionadas**. Primer/último logro y última partida
son referencias, no pruebas de cuándo empezó o terminó la historia. Se conservan las
fechas existentes, se descartan valores 1970 y sincronizar no desplaza un fin aceptado.
Si Steam omite la última partida, puede ofrecerse el último logro válido de caché como
alternativa identificada; si no existe, introduce la fecha conocida a mano. Ignorar no fija una fecha.

Los botones **Fin / Inicio** de Estadísticas eligen qué fechas guardadas definen el
año/mes, incluyendo Replays; se mantienen al abrir un mes. Un juego sin fecha no se
asigna a un año desde el tiempo total. La actividad de logros indica sus fechas UTC por separado.
Consulta [contrato y límites de fechas](https://github.com/David-H-Afonso/GamesDatabase.Api/blob/HEAD/DOCS/STEAM_DATES.es.md).

CSV/JSON/ZIP tienen ámbitos diferentes. Para recuperar auth/historial/caché
completos sigue haciendo falta una copia SQLite consistente con WAL y restauración
aislada. Nunca restaures sobre cambios más recientes sin acordar reconciliación.

Al importar una copia completa sobre una biblioteca con datos, la app enseña primero un
resumen de lo que se añadirá, sobrescribirá y quitará, y pide confirmación. Antes de escribir
guarda una copia de lo que tenías; desde la misma pantalla puedes descargar las últimas cinco
y deshacer la última operación.

## Errores y conflictos

- Reintenta lecturas explícitamente; un origen ausente no se cambia por toda la biblioteca.
- Ante409, recarga y revisa el borrador.
- Ante base ocupada, conserva el recibo de una importación correcta y reintenta solo
  ajustes pendientes si procede; no repitas todo el importador Steam ante un resultado incierto.
- Un save fallido conserva borrador/selección; no repite mutaciones automáticamente.
- Administración conserva los borradores de catálogo y revisiones de reversión de
  Auditoría fallidos con el error dentro del diálogo. Una lectura fallida no se
  presenta como un registro de auditoría vacío.
- Si Preferencias no puede actualizarse, los valores en caché se identifican y quedan
  en solo lectura. Pulsa **Reintentar** antes de editar; abrir o reintentar no los guarda.
- Reporta ruta, pasos, resultado esperado/real, navegador y versión. No adjuntes
  tokens, env privados o bases a un issue público.
