# UI-KIT — brief para la fase 2 (pantallas)

Contrato: `DESIGN.md`. Referencia de calidad: `src/screens/LoginScreen.tsx` y `RegisterScreen.tsx`.
Importa siempre de `../ui`, `../theme`, `../i18n/es`, `../navigation/types`.

## Reglas para cada pantalla
1. **Cero hex, cero `fontWeight`, cero `fontSize` sueltos.** Color → `theme.colors.<token>`; texto → `<Text variant>`.
   Estilos con `const makeStyles = (t: Theme) => StyleSheet.create({...})` fuera del componente + `useThemedStyles(makeStyles)`.
2. **Todo texto visible en `src/i18n/es.ts`**, único punto de entrada: `import { es, t } from '../i18n/es'`. Las secciones grandes viven en `es.boxes.ts`, `es.detail.ts`, `es.find.ts`, `es.people.ts` y se montan en `es` (`es.boxes`…); nunca se importan directo. En pantalla, alias local: `const tb = es.boxes;`. Con variables, función: `count: (n) => …`. Tono: tuteo; «Borrar» (nunca «Eliminar»); «Quitar» solo para sacar algo de una lista sin destruirlo (foto antes de subir, etiqueta, miembro); «Guardar» confirma formularios; «Deshacer» en `es.common.undo`.
3. **Sin `paddingTop: 60` ni `TouchableOpacity`**: `Screen` pone safe areas; todo lo pulsable es `Pressable`/`Button`/`IconButton`/`Card`.
4. **Sin `Alert`** salvo borrar cuenta / salir con cambios pendientes. Éxito o error de red → `toast.show`; error de campo → `Field error`; borrar → `HoldToConfirm`.
5. **Iconos**: `lucide-react-native`, nunca emojis ni caracteres (`'<'`, `'✕'`). Se pasan como componente: `icon={Trash2}`.
6. **Texto naranja pequeño** → `colors.accentText` (accent sobre papel no llega a AA). `accent` es para fondos, iconos y la cinta.
7. **Movimiento**: escalonado solo en la primera carga (`useStagger`); nada al teclear, buscar, refrescar o cambiar pestaña. Solo `transform`/`opacity`.
8. **Lógica**: mueve, no reescribas (DESIGN.md §4). No toques `src/store`, `src/services`, `src/types`.
9. Toque mínimo 44×44 (`TOUCH_MIN` de `../theme`, nunca `44` literal); `accessibilityLabel` en todo `IconButton` y en tarjetas (nombre del color con `boxColorName(hex)`).

## Tema — `useTheme()` / `useThemedStyles(factory)`
`{scheme, isDark, colors, type, space, radius, motion, fonts, floating}`.
- `colors`: bg, surface, surfaceSunken, line, ink, inkMuted, inkFaint, accent, onAccent, accentSoft, accentText, kraft, success, warning, danger, onDanger, scrim, shadow.
- `space`: xs 4 · sm 8 · md 12 · lg 16 · xl 20 · xxl 24 · xxxl 32 · huge 48 · screen 20. `radius`: chip 8 · control 12 · card 16 · sheet 24 · pill.
- `motion`: easeOut/easeInOut/easeDrawer, press 120 · fast 180 · base 240 · sheet 320, spring, exitFactor 0.7. `floating` = la única sombra.
- `boxColors` (8 `{hex,name}`, paleta única crear/editar), `boxColorName(hex)` e `isBoxColor(hex)` desde `../theme`.

## Componentes (`src/ui`)
**Screen** — fondo, safe areas, teclado, scroll. Props: `edges` (`['top']` por defecto; `['top','bottom']` fuera de pestañas), `scroll`, `keyboard`, `padded`, `background: 'bg'|'surface'`, `scrollProps`, `contentStyle`.
`<Screen scroll keyboard edges={['top','bottom']}>…</Screen>` · Con `FlatList`: `<Screen padded={false}>` y `contentContainerStyle` con `space.screen`.

**Header** — `title`, `eyebrow` (mono pequeño encima), `subtitle`, `size: 'large'|'compact'`, `back` (vuelve con `navigation.goBack()`), `right`, `showStatus` (true: pinta `StatusPill`).
`<Header title={t.boxes.title} right={<IconButton icon={Plus} accessibilityLabel={t.boxes.new} onPress={…} />} />`
`<Header title={c.name} eyebrow={\`${c.row}·${c.column}\`} back size="compact" />`

**Text** — `variant`: display · title · heading · body · bodyStrong · label · caption · mono; `color` (token, `ink` por defecto); `align`. Títulos llevan rol `header`.
`<Text variant="mono" color="inkMuted">{qr}</Text>`

**Pressable** — base de lo pulsable: escala 0.97 (opacidad si «Reducir movimiento»). `haptic?: 'light'|'success'|'warning'|'selection'`, `pressScale`.
`<Pressable onPress={open} accessibilityLabel={item.name}>…</Pressable>`

**Button** — `label`, `onPress`, `variant: primary|secondary|ghost|danger`, `size: md (52)|sm (44)`, `icon`, `loading`, `loadingLabel`, `disabled`, `fullWidth`. Primario lanza háptica ligera.
`<Button label={t.detail.addItems} icon={Camera} onPress={add} fullWidth />`

**IconButton** — `icon`, `accessibilityLabel` (obligatorio), `variant: plain|tonal|outline`, `color`, `iconSize` (22).
`<IconButton icon={Pencil} accessibilityLabel={t.detail.edit} onPress={edit} variant="tonal" />`

**Field** — `TextInput` con etiqueta visible. `label`, `error`, `hint`, `secure` (ojo mostrar/ocultar), `mono`, y todas las props de `TextInput`; `ref` reenviado.
`<Field label={t.box.name} value={name} onChangeText={setName} error={errors.name} returnKeyType="next" />`

**Card** — superficie con borde 1 px, sin sombra. `onPress` (la vuelve pulsable), `tapeColor` (franja de la caja), `padding` (16; 0 para fotos).
`<Card tapeColor={c.color} onPress={…} accessibilityLabel={\`${c.name}, ${boxColorName(c.color)}\`}>…</Card>`

**Chip** — `label`, `onPress` (sin él es etiqueta fija), `selected`, `icon`, `accessibilityLabel`. Háptica `selection`.
`<Chip label={roleLabel(m.role)} selected={m.role === 'admin'} />`

**Sheet** — hoja inferior ligera para detalle en la misma pantalla. `visible`, `onClose`, `title`, `children`. Arrastre con muelle, cierra por velocidad. **Esquiva el teclado sola** (sube con él en el hilo de UI): no añadas espaciadores ni alturas de teclado en el contenido. Formularios largos NO: ruta `formSheet`.
`<Sheet visible={open} onClose={() => setOpen(false)} title={t.scan.result}>…</Sheet>`

**toast / ToastHost** — host ya montado en `App.tsx` (sale encima de hojas nativas). `toast.show(msg)` o `toast.show({message, tone: 'neutral'|'success'|'warning'|'error', duration, action})`, `toast.hide()`. `action: {label, onPress}` pinta un botón de texto a la derecha (5 s en pantalla); úsalo para «Deshacer» cuando revertir sea seguro (devolver un prestado, borrar recientes). No en borrados con mantener-para-borrar.
`toast.show({message: t.item.saved, tone: 'success'});`

**StatusPill / useSyncStatus** — píldora única de estado (fallidas > sin conexión > pendientes > datos guardados) con hoja de detalle, sincronizar, reintentar y descartar. «Datos guardados» cubre la lista de cajas Y la búsqueda servida desde la caché (`searchFromCache`): ninguna pantalla pinta su propio aviso de caché. `Header` ya la pinta; no vuelvas a poner banners de red. `useSyncStatus()` → `{kind, failed, pending, isOffline}` para decidir lógica (p. ej. desactivar subir foto sin red).

**EmptyState** — `icon`, `title`, `message`, `action: {label, onPress, icon}` (una sola acción).
`<EmptyState icon={Package} title={t.boxes.emptyTitle} action={{label: t.boxes.createFirst, onPress: create}} />`

**Skeleton / SkeletonText** — `width`, `height`, `radius`; `SkeletonText lines`. Úsalos en la primera carga en vez de `ActivityIndicator` a pantalla completa.

**HoldToConfirm** — sustituye el `Alert` de borrar. `label`, `onConfirm`, `icon` (Trash2), `disabled`. Se mantiene 1,2 s. Con lector de pantalla confirma al activar.
`<HoldToConfirm label={t.item.holdToDelete} onConfirm={remove} />`

**Thumb** — miniatura de artículo (foto o hueco con icono; si la URL falla, hueco). `uri`, `size` (sin él: ancho del padre 1:1), `radius: 'control'|'chip'|'none'`. Única para filas, rejilla, prestados y resultados. Memo.
`<Thumb uri={itemThumb(item)} size={64} />` (`itemThumb` en `src/screens/items.ts`: miniatura o foto, `''` si no hay).

**Notice** — aviso en línea con cinta de color: `icon`, `title`, `message`, `tone: warning|danger|inkMuted|accent`, `style`.
`<Notice icon={WifiOff} title={detail.item.loanOffline} />`

**OfflineNote** — aviso compacto «esto necesita conexión» (borde ámbar, `WifiOff`). Solo `message`. Para pantallas que no funcionan sin red (Prestados, Equipos).
`{isOffline ? <OfflineNote message={t.needsNetwork} /> : null}`

**FormError** — error de formulario completo (no de un campo): `title` + `message` sobre fondo suave, rol `alert`.
`{errors.form ? <FormError title={t.auth.loginFailed} message={errors.form} /> : null}`

**formatPosition / formatLocation** — formato único de posición `fila·columna` (`1·A`); `formatLocation('A1')` convierte la `location` del servidor. Nunca muestres «A1» crudo. En texto largo: `t.common.place(row, column)` («Fila 1 · Columna A»).

**errorText / joinError / isEmail / formatBorrowedDate** (`ui/format.ts`) — `errorText(t.x.deleteFailed, error)` → «Prefijo. Mensaje de la API» (si el prefijo ya cierra con punto, solo espacio); `joinError(prefijo, texto)` cuando el mensaje ya es texto. `isEmail(v)`: la única validación de correo. `formatBorrowedDate(iso)`: «Hoy», «Ayer», «Hace 3 días»…

**Logo** — `size`, `variant: 'symbol'|'wordmark'`. **haptics** — `haptics.success()` al leer QR y al guardar; `warning` al borrar.

**useStagger({active?, cap?})** — escalonado de la primera carga (40 ms entre elementos; lee «Reducir movimiento» por dentro). Devuelve `enter()`: sin índice usa un contador que vuelve a 0 en cada render; `enter(i)` usa un índice explícito. `active` puede ser un booleano o un ref (se lee en cada llamada; úsalo en listas virtualizadas); `cap: 8` deja sin animar del 8.º en adelante.
`const firstLoadRef = useRef(true); const enter = useStagger({ active: firstLoadRef, cap: 8 });` → `<Animated.View entering={enter()}>`. Apaga el ref en un efecto tras la primera carga. `enterStagger(index, reduced)` queda como pieza base.

**exitMs(base) / layoutTransition(reduced)** — salida = `base × exitFactor` redondeado (`FadeOut.duration(exitMs(motion.fast))`); `layoutTransition(reduced)` = `LinearTransition` base/easeInOut, o nada con «Reducir movimiento».

## Navegación (`src/navigation`)
- Tipos en `navigation/types.ts`: `RootStackParamList`, `MainTabParamList`, `RootNavigation` (pila), `TabNavigation<'Home'>` (pestaña).
- Pestañas: `Home` (Cajas), `SearchTab`, `Borrowed`, `Profile` (Yo). Escanear = botón central → ruta raíz `Scanner` (`fullScreenModal`; el visor trae su propio botón cerrar).
- Hojas: `EditContainer` y `NewContainer{pendingQrCode?}` son `formSheet` (detent 0.94). El escáner abre `NewContainer` directamente con la etiqueta. **En una ruta `formSheet`, envuelve `<Screen>` en `<View style={{flex: 1, backgroundColor: surface}}>`**: si `Screen` es la raíz, iOS 27 deja un hueco vacío arriba de la hoja.
- `BorrowedItemsScreen` es pestaña: su botón «volver» sobra. `SettingsScreen` es «Yo».
- En una pestaña, `useNavigation<TabNavigation<'Home'>>()`; en la pila, `useNavigation<RootNavigation>()`.

## Cabeceras (una sola mano)
- Raíz de pestaña: `Header` grande, sin volver.
- Pantalla de contenido apilada (Detalle de caja, Equipos, Detalle de equipo): `Header back` con título grande.
- Pantalla de herramienta o formulario apilado (Artículo, Añadir artículos): `Header back size="compact"`.
- Hoja `formSheet`: `Header size="compact" showStatus={false}` con `IconButton` cerrar (`X`, `tonal`) a la derecha.

## Cola offline
`useQueueAutoSync()` (`src/hooks`) sincroniza la cola sola al volver la red o al aparecer pendientes. Está montado una vez en `RootNavigator` (solo con sesión); ninguna pantalla lo repite.

## Versión de la app
`src/screens/people/appVersion.ts` lo genera `scripts/sync-version.js` desde `MARKETING_VERSION` y `CURRENT_PROJECT_VERSION` de `project.pbxproj`. Corre solo cada vez que Metro arranca o arma el bundle (también el de Xcode), así que «Yo» siempre coincide con el binario. A mano: `npm run sync-version`. No lo edites.

## Modo demostración (solo desarrollo)
Sesión simulada y datos de ejemplo en memoria para ver todas las pantallas sin servidor ni contraseñas.
- Encender: `cp demo.local.example.json demo.local.json` (no versionado) y reiniciar Metro (`npm start -- --reset-cache`). Apagar: borra el archivo o pon `"enabled": false` y reinicia Metro.
- Opciones: `dataset` (`full` | `empty`), `latencyMs`, `hangPattern` (regex sobre `"GET /containers"`; esas peticiones nunca responden → estado cargando), `networkDownAfterLoad` (llena la caché y «se cae» la red → píldora de datos guardados), `initialRoute` (pila de rutas: `[{"name":"Main","tab":"Profile"},{"name":"TeamDetail","params":{"teamId":"team-casa"}}]`).
- Etiquetas para el escáner: las cajas usan `7f3c2a10-1b2c-4d3e-8f40-00000000000N` (N = 1…8); `…0000000000ff` es una etiqueta sin caja (404).
- Seguridad: `metro.config.js` solo sustituye `src/dev/demoMode.ts` (apagado) por `src/dev/demo/demoMode.on.ts` si el archivo dice `enabled: true` **y** el bundle es del servidor de desarrollo o para el **simulador** (`PLATFORM_NAME=iphonesimulator`). Un archive para App Store (iphoneos) o Android nunca lo contiene. Engancha sin tocar `src/services`: cambia el adaptador de la instancia axios de `api` y `api.getStoredSession`.

## Pruebas
`npx tsc --noEmit`, `npm test`, `npx eslint src` y abrir en el simulador iOS 27.2 (claro y oscuro) antes de dar por buena una pantalla.
