import { formatPosition } from '../ui/format';
/**
 * Textos de Detalle de caja, Añadir artículos y Artículo.
 * Sección de `es.ts` (`es.detail`); no se importa directo.
 */
export const detail = {
  box: {
    edit: 'Editar caja',
    showQr: 'Ver código QR',
    breadcrumbLabel: 'Ruta de la caja',
    openParent: (name: string) => `Ir a la caja ${name}`,
    current: (name: string) => `${name}, caja actual`,
    position: formatPosition,
    positionA11y: (row: number, column: string) =>
      `Fila ${row}, columna ${column}`,
    code: (code: string) => `QR ${code}`,
    codeA11y: 'Código de la etiqueta',
    codePending: 'QR pendiente',
    team: (name: string) => `Equipo ${name}`,
    fromCache: 'Datos guardados en el teléfono',
    colorA11y: (color: string) => `Color ${color}`,
    children: 'Cajas dentro',
    childA11y: (name: string, color: string) => `Abrir caja ${name}, ${color}`,
    items: 'Artículos',
    count: (n: number) => String(n),
    showGrid: 'Ver como cuadrícula',
    showList: 'Ver como lista',
    addItems: 'Añadir artículos',
    emptyTitle: 'Esta caja está vacía',
    emptyMessage:
      'Toma fotos de lo que guardas aquí; la IA les pone nombre y etiquetas.',
    loadFailedTitle: 'No se pudo abrir la caja',
    refreshFailed: 'No se pudo actualizar la caja; ves la última copia.',
    errors: {
      notFound: 'Esta caja ya no existe o fue eliminada.',
      forbidden:
        'Esta caja pertenece a otro usuario o a un equipo al que no perteneces.',
      network: 'Sin conexión o el servidor no responde. Intenta de nuevo.',
    },
  },
  qr: {
    title: 'Código de la caja',
    hint: 'Imprímelo y pégalo en la caja. Al escanearlo verás lo que hay dentro.',
    imageA11y: (name: string) => `Código QR de la caja ${name}`,
    share: 'Compartir código',
    shareMessage: (name: string, code: string) =>
      `Caja «${name}» en BoxFinder. Código: ${code}`,
    shareFailed: 'No se pudo abrir el menú para compartir.',
    pendingTitle: 'El código aún no existe',
    pendingMessage:
      'Esta caja se creó sin conexión. Su código QR se genera en cuanto se sincronice con el servidor.',
  },
  tile: {
    photoA11y: (name: string) => `Foto de ${name}`,
    noPhoto: 'Sin foto',
    borrowed: 'Prestado',
    borrowedTo: (who: string) => `Prestado a ${who}`,
    confidence: (pct: number) => `IA ${pct} %`,
    more: (name: string) => `Más acciones para ${name}`,
    deleteAction: 'Borrar artículo',
  },
  actions: {
    open: 'Abrir artículo',
    holdToDelete: 'Mantén para borrar',
    deleted: (name: string) => `«${name}» borrado`,
    deleteFailed: 'No se pudo borrar el artículo.',
  },
  add: {
    title: 'Añadir artículos',
    done: 'Listo',
    camera: 'Tomar foto',
    cameraHint: 'Abre la cámara',
    gallery: 'Galería',
    galleryHint: 'Hasta 5 fotos por tanda',
    intro:
      'Sigue tomando fotos: la IA nombra y etiqueta cada una mientras tanto.',
    offlineTitle: 'Subir fotos necesita conexión',
    offlineMessage:
      'La IA identifica cada foto en el servidor. Conéctate a internet para añadir artículos; lo que ya está en la caja sigue disponible.',
    tempTitle: 'Esta caja aún no se sincroniza',
    tempMessage:
      'Se creó sin conexión. Cuando se suba al servidor podrás añadirle fotos.',
    emptyTitle: 'Fotografía lo que guardas',
    emptyMessage: 'Un objeto por foto funciona mejor.',
    summary: (done: number, busy: number) => {
      const parts: string[] = [];
      if (done > 0) {
        parts.push(done === 1 ? '1 identificado' : `${done} identificados`);
      }
      if (busy > 0) {
        parts.push(`${busy} en proceso`);
      }
      return parts.join(' · ');
    },
    queued: 'En espera',
    uploading: 'Subiendo foto',
    identifying: 'Identificando',
    retry: 'Reintentar',
    remove: 'Quitar foto',
    removeItem: (name: string) => `Quitar ${name}`,
    removeFailed: 'No se pudo quitar el artículo.',
    rowA11y: (name: string) => `${name}. Abrir artículo`,
    added: (n: number) =>
      n === 1 ? 'Se añadió 1 artículo' : `Se añadieron ${n} artículos`,
    errors: {
      cameraUnavailable: 'La cámara no está disponible en este dispositivo.',
      permission:
        'BoxFinder no tiene permiso para usar la cámara o la fototeca. Actívalo en Ajustes.',
      generic: 'No se pudo obtener la foto.',
    },
  },
  item: {
    title: 'Artículo',
    photoA11y: (name: string) => `Foto de ${name}`,
    noPhoto: 'Este artículo no tiene foto',
    confidence: (pct: number) => `IA ${pct} %`,
    name: 'Nombre',
    namePlaceholder: 'Qué es',
    description: 'Descripción',
    descriptionPlaceholder: 'Detalles que te ayuden a encontrarlo',
    category: 'Categoría',
    tags: 'Etiquetas',
    tagsHint: 'Sirven para encontrarlo al buscar. Toca una para quitarla.',
    newTag: 'Nueva etiqueta',
    newTagPlaceholder: 'Escribe y pulsa añadir',
    addTag: 'Añadir etiqueta',
    removeTag: (tag: string) => `Quitar etiqueta ${tag}`,
    noTags: 'Sin etiquetas todavía.',
    loan: 'Préstamo',
    loanSwitch: 'Está prestado',
    loanHint: 'Anota a quién se lo dejaste para no perderle la pista.',
    borrowedTo: '¿A quién?',
    borrowedToPlaceholder: 'Nombre de la persona',
    borrowedNote: 'Nota',
    borrowedNotePlaceholder: 'Opcional: cuándo lo devuelve, en qué estado…',
    borrowedSince: (date: string) => `Prestado desde el ${date}`,
    loanOffline:
      'Sin conexión: los cambios del préstamo solo se guardan con internet.',
    location: 'Está en',
    save: 'Guardar',
    saving: 'Guardando',
    saved: 'Artículo guardado',
    savedOffline: 'Guardado en el teléfono; se enviará al volver la conexión.',
    saveFailed: 'No se pudo guardar el artículo.',
    loanSavedRestFailed:
      'El préstamo sí se guardó, pero los demás datos no. Vuelve a intentarlo.',
    loanBlocked:
      'Sin conexión no se puede cambiar el préstamo. No se guardó nada: conéctate o deshaz ese cambio.',
    holdToDelete: 'Mantén para borrar el artículo',
    deleted: 'Artículo borrado',
    deleteFailed: 'No se pudo borrar el artículo.',
    errors: {
      nameRequired: 'Escribe un nombre',
      borrowedToRequired: 'Indica a quién se lo prestaste',
    },
    categories: {
      ropa: 'Ropa',
      decoracion: 'Decoración',
      herramientas: 'Herramientas',
      electronica: 'Electrónica',
      libros: 'Libros',
      juguetes: 'Juguetes',
      cocina: 'Cocina',
      documentos: 'Documentos',
      deportes: 'Deportes',
      jardin: 'Jardín',
      otro: 'Otro',
    } as Record<string, string>,
  },
} as const;
