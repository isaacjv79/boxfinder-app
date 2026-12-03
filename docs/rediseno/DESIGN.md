# BoxFinder — rediseño 2026-12 (contrato de diseño)

Fuente de verdad para quien implemente. El backend NO cambia. La lógica de
`src/store`, `src/services` y `src/types` se conserva; solo se toca si un punto
de «Bugs a corregir» lo pide.

## 1. Idea de marca: «la etiqueta»

BoxFinder es la etiqueta pegada en la caja. La marca toma el lenguaje de una
etiqueta de almacén: papel cálido, tinta, cinta naranja de precinto y códigos en
monoespaciada. Táctil y honesta. Las fotos de los objetos son las protagonistas.

**Prohibido** (delata plantilla): degradados violeta/azul, emojis como iconos,
tarjetas idénticas con icono arriba, sombras difusas grandes, vidrio/blur en el
contenido, texto centrado en todo.

### Símbolo
El «ojo» de un código QR (cuadrado redondeado con marco y núcleo) es a la vez
una caja vista desde arriba y una diana: *encontrar*. Marco en tinta, núcleo en
naranja precinto, esquinas con radio ~22 % del lado. Icono de app: fondo
`paper`, símbolo centrado ocupando ~56 %. Sin texto en el icono.
Logotipo: símbolo + «BoxFinder» en Bricolage Grotesque 700, tracking −2 %.

### Color (tokens; nunca hex sueltos en pantallas)

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `bg` | `#F6F2EA` | `#12110E` | fondo de pantalla (papel) |
| `surface` | `#FFFDF8` | `#1C1A16` | tarjetas, hojas |
| `surfaceSunken` | `#ECE6DA` | `#0C0B09` | campos, huecos |
| `line` | `#DDD5C6` | `#2E2A23` | bordes 1 px |
| `ink` | `#17150F` | `#F3EEE4` | texto principal |
| `inkMuted` | `#6B6558` | `#A39C8D` | texto secundario |
| `inkFaint` | `#9A9384` | `#6F695D` | placeholder, deshabilitado |
| `accent` | `#F0541E` | `#FF6A36` | acción principal, precinto |
| `onAccent` | `#FFFFFF` | `#17150F` | texto sobre accent |
| `accentSoft` | `#FCE3D8` | `#3A1E12` | fondos de énfasis |
| `kraft` | `#C9A27A` | `#8A6E51` | detalles de cartón |
| `success` | `#2F7D4F` | `#5DBB84` | |
| `warning` | `#B7791F` | `#E0A94A` | sin conexión, pendiente |
| `danger` | `#C8321E` | `#F0705C` | borrar |

Contraste mínimo AA (4.5:1 texto, 3:1 iconos/bordes de control). Sigue el modo
del sistema (`useColorScheme`); claro es el diseño de referencia.

**Colores de caja** (una sola paleta para crear y editar; se guardan como hex en
`Container.color`): `#F0541E` precinto, `#C9A27A` kraft, `#2F7D4F` bosque,
`#2B6CB0` azul, `#7A4FB5` ciruela, `#C8321E` rojo, `#B7791F` mostaza,
`#3F4A5A` pizarra. Cada uno con nombre en español para accesibilidad. Un color
guardado que no esté en la paleta se muestra tal cual y se añade como opción
«actual» al editar.

### Tipografía
- Títulos: **Bricolage Grotesque** 600/700.
- Texto e interfaz: **Instrument Sans** 400/500/600.
- Códigos (QR, fila/columna, contadores): **JetBrains Mono** 500, cifras tabulares.
- Archivos estáticos .ttf en `mobile/assets/fonts/` (licencia OFL, desde los
  paquetes npm `@expo-google-fonts/*`, que traen los .ttf), enlazados con
  `react-native.config.js` + `npx react-native-asset`. En iOS se referencian por
  nombre PostScript.
- Escala: display 34/38, title 26/30, heading 20/24, body 16/22, label 14/18,
  caption 12/16, mono 13/16. Respeta Dynamic Type hasta 1.3×
  (`maxFontSizeMultiplier`).

### Forma y espacio
- Rejilla de 4. Espacios: 4, 8, 12, 16, 20, 24, 32, 48. Margen de pantalla 20.
- Radios: 8 (chips), 12 (campos, botones), 16 (tarjetas), 24 (hojas).
- Bordes de 1 px `line` en vez de sombras. Una sola sombra permitida: elementos
  flotantes (botón de escanear, hoja).
- Zona de toque mínima 44×44.
- Safe areas con `useSafeAreaInsets` (hoy hay `paddingTop: 60` a mano en 10 pantallas: eliminar).

### Iconos
`lucide-react-native`, trazo 1.75, tamaño 22 (20 en chips). Ningún emoji ni
carácter de texto como icono.

## 2. Movimiento (reglas de Emil Kowalski)

Cuanto más se repite una acción, menos se anima. Todo movimiento responde a:
respuesta al toque, continuidad espacial o cambio de estado.

| Token | Valor |
|---|---|
| `easeOut` | `cubic-bezier(0.23, 1, 0.32, 1)` — entradas y salidas |
| `easeInOut` | `cubic-bezier(0.77, 0, 0.175, 1)` — movimiento en pantalla |
| `easeDrawer` | `cubic-bezier(0.32, 0.72, 0, 1)` — hojas |
| `press` | 120 ms |
| `fast` | 180 ms |
| `base` | 240 ms |
| `sheet` | 320 ms |
| muelle gestos | `damping 20, stiffness 220, mass 1` (rebote apenas visible) |

Reglas duras:
- Solo `transform` y `opacity` (en el hilo de UI con Reanimated). Nunca animar
  alto/ancho/márgenes salvo `LinearTransition` de layout en listas cortas.
- Nunca `ease-in`. Nunca entrar desde `scale(0)`: desde 0.96 + opacidad 0.
- Salida más rápida que entrada (~70 %).
- Todo lo pulsable se encoge a 0.97 al presionar (`Pressable` propio).
- Escalonado: 40 ms entre elementos, máx. 8, solo en la primera carga de la
  pantalla; nunca al volver ni al refrescar.
- Teclear, buscar y cambiar de pestaña: sin animación de contenido.
- Gestos con muelle e interrumpibles; descartar por velocidad, no solo distancia.
- Respeta «Reducir movimiento»: se quedan los fundidos, se quita el desplazamiento.
- Háptica: `impactLight` al presionar acción principal, `notificationSuccess`
  al leer un QR y al guardar, `notificationWarning` al borrar, `selection` al
  cambiar de pestaña o chip.

Momentos con carácter (pocos, a propósito):
1. **Escaneo**: las esquinas del visor se cierran sobre el QR, háptica, y la
   caja sube en una hoja inferior sin tapar la cámara.
2. **Caja → detalle**: la tarjeta crece hacia la cabecera (elemento compartido
   si es estable; si no, empuje nativo. No forzar).
3. **Captura en ráfaga**: cada foto vuela a una tira de miniaturas; la etiqueta
   de la IA aparece después con fundido, sin bloquear la siguiente foto.
4. **Primera caja**: única celebración (símbolo que «sella» con escala 1.06→1).
5. **Borrar**: mantener presionado con relleno progresivo (lento al presionar,
   200 ms al soltar) en lugar de `Alert`.

## 3. Estructura

Pestañas (barra inferior nativa, 4 + acción central):

1. **Cajas** — lista por ubicación, buscador arriba que lleva a Buscar.
2. **Buscar** — búsqueda global; resultados agrupados artículo → `Ubicación › Caja`.
3. **Escanear** (botón central destacado, abre a pantalla completa).
4. **Prestados** — sale de Ajustes: es función principal.
5. **Yo** — perfil, Equipos, sincronización, cuenta, versión real (leída del binario).

Pila sobre las pestañas: `ContainerDetail`, `AddItems`, `EditItem`,
`EditContainer` (hoja), `NewContainer` (hoja; hoy es un Modal dentro de Home),
`Teams`, `TeamDetail`. Hojas con `presentation: 'formSheet'` de native-stack
(detents nativos), sin librería extra.

Rutas y parámetros existentes se conservan con el mismo nombre
(`ContainerDetail{containerId}`, `EditContainer{container}`,
`AddItems{containerId}`, `EditItem{item}`, `TeamDetail{teamId}`); se añaden
`NewContainer{pendingQrCode?}`, `Borrowed` (pestaña) y `Profile` (pestaña «Yo»).
Se eliminan la ruta muerta `Search` de la pila y el tipo `QRScanner`.

### Estado de conexión: una sola pieza
Los 5 avisos apilados de Inicio se sustituyen por **una** píldora de estado bajo
la cabecera (prioridad: fallidas > sin conexión > sincronizando > datos
guardados). Tocarla abre una hoja con el detalle y las acciones (reintentar,
descartar fallidas). Mismo componente en todas las pantallas.

### Avisos
`Alert` solo para confirmar acciones destructivas irreversibles a nivel cuenta
(borrar cuenta, cerrar sesión con cambios pendientes). Lo demás: aviso breve
(toast) arriba, errores en línea junto al campo, y mantener-para-borrar.

### Pantallas — intención
- **Acceso / Registro**: símbolo y logotipo, campos con etiqueta visible, error
  en línea, mostrar/ocultar contraseña. Conserva el bucle de reintentos.
- **Cajas**: secciones por ubicación; tarjeta = franja de color (cinta), nombre,
  `fila·columna` en mono, nº de artículos, hasta 3 miniaturas si existen.
  Deslizar tarjeta → editar / borrar. Vacío: una sola acción «Crea tu primera caja».
- **Nueva caja / Editar caja**: hoja. Columnas A–H completas. Selector de caja
  padre con búsqueda, excluyendo temporales, ella misma y descendientes.
- **Detalle de caja**: cabecera con color y ruta (migas), QR en hoja aparte con
  botón compartir/imprimir, rejilla de fotos (2 columnas) con conmutador a
  lista, cajas hijas en carrusel, botón fijo «Añadir artículos».
- **Añadir artículos**: ráfaga (ver Movimiento 3). Reintento por fila.
- **Artículo**: foto a ancho completo, etiquetas IA como chips, préstamo en
  sección propia.
- **Buscar**: campo con foco automático, recientes locales, resultados con
  miniatura y ruta.
- **Escanear**: visor a pantalla completa, linterna, entrada manual del código,
  resultado en hoja; etiqueta sin caja → ofrece crearla ahí mismo.
- **Prestados**: agrupado por persona, «Devuelto» como botón con texto.
- **Equipos / Detalle**: acciones de dueño solo visibles al dueño.
- **Yo**: perfil, equipos, estado de sincronización, cerrar sesión, borrar cuenta.

Idioma: español. Todos los textos visibles pasan por `src/i18n/es.ts` (objeto
plano tipado) para poder añadir inglés después. No se instala librería de i18n.

## 4. Lógica que se conserva tal cual (mover, no reescribir)
- Home: consumo de `pendingQrCode` y limpieza del parámetro; sincronizar al
  volver la red; validación de fila; 409 = etiqueta en uso → «Crear sin
  etiqueta»; detalle y descarte de operaciones fallidas.
- QRScanner: candado síncrono `scanLock` + `extractQrUuid`; mapeo 404/403/red;
  re-chequeo de permiso al volver de Ajustes.
- ContainerDetail: `hasDataRef` (no tirar datos si falla el refresco); `isTempId`
  (el QR aún no existe).
- EditItem: decisión de pedir la foto completa; diff del préstamo (`''` == null).
- Settings: aviso de cambios sin sincronizar antes de cerrar sesión.
- Login: bucle de reintentos (texto ya no menciona «servidor iniciando»).
- BorrowedItems: `calendarDaysAgo`, `formatBorrowedDate` (exportadas, con tests).
- Reglas offline: lecturas con caché marcadas con `isFromCache`; ids `temp-…`;
  qué requiere red (subir foto, mover, préstamo, equipos, QR de temporales).

## 5. Bugs a corregir de paso
1. `description.trim() || undefined` impide vaciar la descripción (EditItem, EditContainer) → enviar `''`.
2. EditItem sin conexión: guarda a medias si cambió el préstamo → avisar antes y no encolar parcial.
3. TeamDetail: borrar equipo / quitar miembro visibles sin ser dueño.
4. Paletas de color distintas entre crear y editar → una sola (sección 1).
5. Columnas solo A–D al crear.
6. Selector de padre permite ciclos y cajas temporales.
7. Banner «Sincronizando…» mientras la cola solo espera reintento; efecto que re-sincroniza en cada cambio de contador.
8. ContainerDetail: `Alert` en cada error de refresco al volver → aviso discreto.
9. Botón dentro de botón en Buscar.
10. Ajustes muestra versión «1.0.0» escrita a mano.
11. LaunchScreen sigue siendo la plantilla de React Native.
12. Accesibilidad: etiquetas en pestañas y tarjetas; colores con nombre, no hex.

Fuera de alcance por ahora: compartir caja con equipo (`teamId` nunca se envía),
mover artículo de caja, token en Keychain, inglés. Se anotan, no se construyen.

## 6. Pila técnica
RN 0.83.1 se queda (no subir de versión en este cambio).
- `react-native-reanimated` 4.6.x + `react-native-worklets` 0.12.x (tabla oficial
  de compatibilidad para RN 0.83; NO instalar `latest`, exige RN ≥0.87).
- `react-native-gesture-handler` (versión compatible con 0.83).
- `react-native-haptic-feedback`.
- `lucide-react-native` (usa `react-native-svg`, ya instalado).
- `@shopify/flash-list` 2.x solo si una lista lo necesita; `FlatList` por defecto.
- Sin librería de hojas, blur ni imágenes nueva.
- Quitar `@react-native/new-app-screen`.

Estructura de código:
```
src/theme/       tokens.ts (color, tipo, espacio, radios, movimiento), useTheme.ts
src/ui/          Pressable, Text, Button, IconButton, Field, Card, Chip, Sheet,
                 Toast, StatusPill, EmptyState, Skeleton, HoldToConfirm, Screen, Header
src/i18n/es.ts
src/navigation/  RootNavigator.tsx, Tabs.tsx, types.ts
src/screens/     una carpeta o archivo por pantalla; sin StyleSheet con hex
```

Requisito previo de todo: con las dependencias nativas nuevas, la app compila y
**abre en el simulador iOS 27.2** (ciclo UIScene ya adoptado en `AppDelegate.swift`;
no revertirlo).
