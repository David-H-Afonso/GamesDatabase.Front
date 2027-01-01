# Revisión de metadatos y autorrellenado por lotes

[English](METADATA_AUTOFILL.md) · [Guía de uso](USER_GUIDE.es.md)

Son funciones del código fuente. Comprueba en el README qué está publicado y
actualiza primero la API compatible; las versiones anteriores no implementan toda
la revisión v2.

## Revisar un juego

Abre **Opciones del juego → Rellenar información automáticamente**. La búsqueda empieza
sola en todas las fuentes, sin nada que configurar. Primero salen los datos, que ya se pueden
guardar, y las imágenes llegan después sin mover lo que hayas marcado:

1. **Qué juego es.** Una tarjeta dice el juego encontrado, su año, plataformas y las fuentes
   que han aportado. **No es este** abre una lista con una fila por juego, no por fuente, y
   una búsqueda con otro título que nunca renombra el tuyo. Al elegir una fila se envían
   juntas todas sus identidades. La lista se abre sola cuando no hay nada seguro.
2. **Qué cambia.** Lo vacío viene marcado, lo distinto no, y lo que coincide solo se
   enumera. Nada que ya tenga valor se sustituye si no se marca. **Reemplazar también** marca
   de una vez todo lo distinto y la imagen recomendada de cada tipo; sigue sin guardar nada.
3. **Imágenes.** Se ven todas las alternativas, con la actual la primera y elegida. La
   primera alternativa solo se preselecciona si no hay imagen. **No volver a mostrar** se
   recuerda por cuenta; **Buscar logotipos** añade los de SteamGridDB. Si las imágenes fallan,
   los datos siguen listos y **Volver a intentar** repite solo las imágenes.

Si Deku Deals tiene varias fichas parecidas, una pregunta resuelve horas y nota sin cambiar
el juego. Una revisión caducada o un juego editado ofrecen **Actualizar revisión**, que solo
conserva las sugerencias que siguen idénticas. Un dato ausente nunca vacía un campo y un
valor que ya coincide no crea una edición.

Cuando Steam publica una cabecera o cápsula de tienda 2×, el autorrellenado
individual y por lotes la prioriza para el Hero. La revisión muestra las
dimensiones cargadas del Hero actual y del propuesto. Para comparar el arte de
la tienda con la panorámica de la biblioteca de Steam, usa **Editar ficha →
Imágenes → Actualizar hero desde Steam** antes de guardar.

### Procedencia de la crítica

El orden es **Metacritic de la edición Steam (copias de PC) → Metacritic de la plataforma
de tu copia, desde Wikipedia → Metacritic u OpenCritic publicado en Deku Deals**. Deku no
dice de qué plataforma es su Metacritic, así que se usa su OpenCritic, media de todas las
plataformas, si difieren en más de cinco puntos. El juego conserva el proveedor real, no el
predeterminado de la cuenta. Crítica usa /100; el indicador contiguo de usuarios de
Metacritic no es una nota de crítica.

La edición que muestra Deku puede ser de otra plataforma. Su propuesta Metacritic
lo advierte. La confirmación de Reemplazar acepta una vez por ámbito la nota
atribuida de la edición con coincidencia fiable; los lotes de vacíos pueden aceptar
juntas todas las notas cuya única duda sea la plataforma. Una nota que ya coincide
no obliga a revisar otra vez. La nota
atribuida a OpenCritic se identifica como OpenCritic. No se automatiza ni elude
SteamDB: su [FAQ](https://steamdb.info/faq/) prohíbe scraping automatizado. Si ni
Metacritic ni OpenCritic tienen nota y Steam suma al menos diez reseñas, su nota se
calcula con las cifras públicas de reseñas de Steam y la fórmula publicada por SteamDB.
Nunca propone sustituir una nota guardada de Metacritic u OpenCritic. El editor del
juego la calcula a petición en cualquier juego vinculado. Importar y sincronizar no la
escriben, y no se borran ni reclasifican silenciosamente notas ya guardadas.

Historia/completista usa estimaciones HLTB atribuidas en la misma página pública
de Deku, no tiempo del jugador. La revisión manual enseña las horas originales y
su redondeo a enteros. No hay llamadas directas a HLTB, servicio de pago ni claves
nuevas para las duraciones. Se consulta el título/App ID, no las notas personales ni el tiempo jugado.

### Ediciones e imágenes fuera de Steam

Las coincidencias muestran año y plataforma. No se mezclan conflictos conocidos:
un original de 1998 y un remake homónimo de 2026 requieren elegir edición si tu
juego no tiene año/plataforma. Wikidata usa JSON acotado y alias publicados; una
búsqueda sensible a puntuación tiene una alternativa de descubrimiento por palabras,
no una selección aproximada. Los errores se muestran como fuente no disponible.

El Hero prioriza Steam. Para el logo y la portada se comparan originales verificados
de la misma edición, incluidos LaunchBox y recursos oficiales/Wikimedia. El logo
prioriza la transparencia y los píxeles visibles. Una portada externa más grande
debe coincidir con el arte publicado por Steam si está disponible. Las vistas
previas muestran las dimensiones de las imágenes cargadas.
No se reutiliza una carátula como logo o hero. También funciona con exclusivos de
consola. LaunchBox y las fuentes oficiales no necesitan clave; el administrador
puede configurar `STEAMGRIDDB_API_KEY` solo en la API, nunca en el frontend.

Deku se consulta también si faltan fecha o imágenes, aunque crítica y duraciones
ya estén rellenadas. Nunca se usa la editora como si fuera la desarrolladora.

La búsqueda de Deku incluye explícitamente su catálogo Nintendo, PlayStation,
Xbox y Steam, sin aceptar el filtro anónimo predeterminado de Switch/Switch 2.
Eso amplía la búsqueda, no confirma la edición: los títulos ambiguos siguen
requiriendo elección y se conserva la advertencia de plataforma. Si la página
omite Completista, queda sin propuesta; no se sustituye por Historia + Extras.

## Rellenar juegos seleccionados

1. Activa selección en Biblioteca y marca los juegos en Covers, Cards o Row.
2. Usa la acción visible con rayo **Autorrellenar**. Por defecto rellena vacíos.
3. Para reemplazar metadatos existentes, activa **Reemplazar** y acepta la
   advertencia. Esto solo habilita el modo; después debes ejecutar Autorrellenar.

El lote fija esos IDs exactos, no resultados futuros del filtro ni páginas ocultas.
Cambiar cuenta/consulta/selección o terminar una ejecución reinicia el permiso de
reemplazo. Aplica las propuestas fiables sin adivinar identidades ambiguas. No
enriquece nota personal, notas, estado, fechas de partida, tiempo, logros ni vínculo
Steam. Las acciones secundarias pasan al desbordamiento accesible solo cuando no
caben; los buscadores de Biblioteca y global siguen siendo independientes.

La API guarda el trabajo explícito en SQLite. Usa **Continuar en segundo plano**,
cierra la hoja o pulsa Escape para seguir en Biblioteca, Inicio o Administración.
El banner global muestra procesados/total y **Ver detalles / Cancelar autorrellenado**.
Navegar, cerrar sesión o cerrar la web solo detiene la observación, no el trabajo
aceptado. El servidor debe seguir encendido; tras reiniciar la API se retoma lo
pendiente al poder recuperar el lease del proceso anterior (hasta dos minutos).
No se programa un escaneo periódico ni se descubren nuevos juegos automáticamente.

Los resultados separan actualizados, sin cambios, elecciones, parciales, fallidos y
cancelados, y enumeran los campos realmente guardados. La ausencia de HLTB opcional
no es una duda de edición. Se prefiere el título exacto y después una sola
coincidencia cosmética (puntuación, espacios, acentos o marcas), nunca otra secuela,
DLC o remaster. Al guardar una revisión se pasa al siguiente juego pendiente. **Dejar
como está** cierra uno sin cambiarlo y Anterior/Siguiente lo saltan de momento. El resto,
el filtro y la lista se conservan. El menú
de cuenta **Autorrellenado** permite recuperar lotes anteriores, incluidos avisos ocultos.

Solo **Cancelar autorrellenado** detiene lo pendiente. Una transacción iniciada puede
terminar; no se deshace lo guardado. Un juego editado después de encolar el lote
requiere una elección manual nueva, en vez de sobrescribir esos cambios.

**Reintentar información pendiente** hace una consulta nueva solo de los resultados
fallidos, parciales o cancelados. Nunca repite altas/importaciones Steam ni reenvía
automáticamente un guardado incierto. Las pausas de proveedor se guardan y el worker
reintenta lecturas transitorias hasta tres veces por elemento antes de conservar
un resultado fallido/parcial. Guardado y recibo del elemento se confirman en la
misma transacción SQLite: recuperar el trabajo no repite un elemento confirmado.
El envío usa un identificador idempotente; un POST incierto se reconcilia con GET,
no con otro inicio automático. Recargar recupera el estado sin volver a enviarlo.

## Activarlo tras añadir/importar

Al final de **Añadir juego**, marca **Intentar rellenar información tras importar**.
Tras confirmar altas/importaciones y sus ajustes, inicia el mismo lote de vacíos
con los IDs nuevos/vinculados confirmados. Un recibo existente/omitido no autoriza
sobrescribir ese registro.

La opción empieza desmarcada en cada lote nuevo. Un fallo de información no elimina
juegos añadidos ni vínculos Steam. Si no puede iniciarse, se conservan los recibos
correctos y terminar no repite esas altas/importaciones. Los borradores cerrados
solo viven en memoria. Únicamente la preferencia explícita Steam activado/desactivado
se conserva por cuenta como booleano, nunca títulos, borradores o sesiones. Al abrir
se enfoca el título.

## Refrescar imágenes por separado

El trabajo persistente anterior es el autorrellenado de metadatos, incluidas sus
propuestas de imágenes. El refresco de un solo rol descrito abajo sigue validando
la carga de imagen en el navegador; no es una tarea desatendida del servidor.

Elige Logo, Hero o Cover y **Refrescar imagen**. Lee el App ID Steam propio actual,
carga un candidato y guarda solo ese rol revisado. No vacía primero la URL, no
sincroniza jugadores ni restaura una URL antigua sobre una edición concurrente.
Sin candidato disponible conserva la URL anterior. Un refresco confirmado de la
misma URL puede reintentar su visualización sin inventar una edición del juego.

Ante conflicto o plan caducado, vuelve a consultar. Tras un guardado interrumpido,
comprueba el juego real. Pruebas y capturas locales no certifican disponibilidad
Steam, hosting, dispositivos físicos ni tecnología de asistencia.
