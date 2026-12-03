import { formatPosition } from '../ui/format';
/**
 * Textos de la pestaña Cajas y de las hojas Nueva caja / Editar caja.
 * Sección de `es.ts` (`es.boxes`); no se importa directo.
 */
export const boxes = {
  title: 'Cajas',
  count: (n: number) => (n === 1 ? '1 caja' : `${n} cajas`),
  newBox: 'Nueva',
  newBoxA11y: 'Nueva caja',
  addAnother: 'Nueva caja',
  searchPlaceholder: 'Busca un objeto o una caja',
  searchA11y: 'Buscar objetos y cajas',
  searchHint: 'Abre la pestaña Buscar',
  loading: 'Cargando cajas',
  noLocation: 'Sin ubicación',
  sectionCount: (n: number) => (n === 1 ? '1 caja' : `${n} cajas`),
  position: formatPosition,
  items: (n: number) => (n === 1 ? '1 artículo' : `${n} artículos`),
  insideOf: (name: string) => `Dentro de ${name}`,
  hasChildren: 'Contiene otras cajas',
  shared: (team: string) => `Compartida con ${team}`,
  cardA11y: (
    name: string,
    color: string,
    row: number,
    column: string,
    items: number,
  ) =>
    `${name}. Color ${color}. Fila ${row}, columna ${column}. ${
      items === 1 ? '1 artículo' : `${items} artículos`
    }`,
  cardHint: 'Abre la caja. Desliza a la izquierda para editar o borrar',
  edit: 'Editar',
  delete: 'Borrar',
  emptyTitle: 'Aún no tienes cajas',
  emptyMessage:
    'Crea una caja, pégale su etiqueta y empieza a guardar fotos de lo que hay dentro.',
  createFirst: 'Crea tu primera caja',
  errorTitle: 'No se pudieron cargar tus cajas',
  refreshFailed: 'No se pudo actualizar la lista',
  deleteTitle: (name: string) => `Borrar «${name}»`,
  deleteMessage: (items: number) =>
    items > 0
      ? `Se borrarán también ${
          items === 1 ? 'el artículo' : `los ${items} artículos`
        } que contiene. No se puede deshacer.`
      : 'La caja está vacía. No se puede deshacer.',
  holdToDelete: 'Mantén para borrar',
  deleted: (name: string) => `«${name}» borrada`,
  deleteFailed: 'No se pudo borrar la caja',

  form: {
    newTitle: 'Nueva caja',
    editTitle: 'Editar caja',
    name: 'Nombre',
    namePlaceholder: 'Ropa de invierno',
    nameRequired: 'Ponle un nombre a la caja',
    position: 'Posición',
    positionHint: 'Dónde está la caja: columna del estante y fila.',
    column: 'Columna',
    columnA11y: (c: string) => `Columna ${c}`,
    currentColumn: (c: string) => `${c} (actual)`,
    row: 'Fila',
    rowRequired: 'La fila debe ser un número mayor que 0',
    rowLess: 'Fila anterior',
    rowMore: 'Fila siguiente',
    positionPreview: (row: string, column: string) =>
      `${row || '–'}·${column}`,
    description: 'Descripción',
    descriptionHint: 'Opcional. Qué hay dentro, en pocas palabras.',
    color: 'Color',
    colorA11y: (name: string) => `Color ${name}`,
    currentColor: 'Actual',
    currentColorA11y: 'Color actual (personalizado)',
    parent: 'Dentro de otra caja',
    parentNone: 'Ninguna (nivel superior)',
    parentA11y: (name: string) => `Dentro de otra caja: ${name}`,
    parentSearch: 'Buscar caja',
    parentSearchPlaceholder: 'Nombre o posición',
    parentEmpty: 'No hay cajas que coincidan',
    parentOffline: 'Mover la caja necesita conexión',
    parentTemp: 'Esta caja aún no se ha sincronizado: no se puede mover todavía',
    parentHint: 'Solo aparecen cajas ya sincronizadas que no estén dentro de esta.',
    qrLinked: 'Se vinculará a la etiqueta escaneada',
    qrInUseTitle: 'Esta etiqueta ya está en otra caja',
    qrInUseMessage:
      'Escanéala de nuevo para abrir esa caja, o crea esta sin etiqueta.',
    createWithoutQr: 'Crear sin etiqueta',
    create: 'Crear caja',
    creating: 'Creando',
    save: 'Guardar',
    saving: 'Guardando',
    created: (name: string) => `«${name}» creada`,
    createdOffline: (name: string) =>
      `«${name}» guardada en el teléfono; se enviará al volver la conexión`,
    saved: 'Cambios guardados',
    savedOffline: 'Guardado en el teléfono; se enviará al volver la conexión.',
    createFailed: 'No se pudo crear la caja',
    saveFailed: 'No se pudo guardar la caja',
    firstBox: 'Tu primera caja',
    firstBoxSub: 'Ya puedes guardar lo que hay dentro.',
  },
} as const;
