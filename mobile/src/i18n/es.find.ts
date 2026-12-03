/**
 * Textos de Escanear y Buscar.
 * Sección de `es.ts` (`es.find`); no se importa directo.
 */
export const find = {
  scan: {
    title: 'Escanear',
    aim: 'Apunta a la etiqueta de la caja',
    looking: 'Buscando caja…',
    close: 'Cerrar escáner',
    torchOn: 'Encender linterna',
    torchOff: 'Apagar linterna',
    torchLabel: 'Linterna',
    manualLabel: 'Escribir código',
    manualHint: 'Para etiquetas dañadas o que no se leen',
    checkingPermission: 'Preparando la cámara',
    permissionTitle: 'Falta permiso de cámara',
    permissionText:
      'BoxFinder usa la cámara solo para leer las etiquetas de tus cajas. Actívala en Ajustes y vuelve aquí.',
    openSettings: 'Abrir Ajustes',
    noCameraTitle: 'No hay cámara disponible',
    noCameraText:
      'Este equipo no tiene cámara. Puedes escribir el código de la etiqueta a mano.',
    // Hoja de entrada manual
    manualTitle: 'Escribir código',
    manualField: 'Código de la etiqueta',
    manualPlaceholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
    manualFieldHint: 'Escribe o pega el código, o el enlace completo.',
    manualInvalid: 'Ese código no es de una etiqueta de BoxFinder.',
    manualSubmit: 'Buscar caja',
    // Resultados
    foundTitle: 'Caja encontrada',
    open: 'Abrir caja',
    scanAnother: 'Escanear otra',
    items: (n: number) => (n === 1 ? '1 artículo' : `${n} artículos`),
    foundA11y: (name: string, color: string, n: number) =>
      `Caja encontrada: ${name}, color ${color}, ${
        n === 1 ? '1 artículo' : `${n} artículos`
      }.`,
    notFoundTitle: 'Etiqueta sin caja',
    notFoundText:
      'Esta etiqueta todavía no está vinculada a ninguna caja. Puedes crear una caja con ella ahora.',
    createWithLabel: 'Crear caja con esta etiqueta',
    forbiddenTitle: 'Sin acceso',
    forbiddenText:
      'Esta caja pertenece a otro usuario o a un equipo al que no perteneces.',
    networkTitle: 'Sin conexión',
    networkText: 'Sin conexión o el servidor no responde. Intenta de nuevo.',
    errorTitle: 'No se pudo abrir la caja',
    invalidTitle: 'Código no reconocido',
    invalidText: 'Este código no es una etiqueta de BoxFinder.',
    labelCode: 'Etiqueta',
  },
  search: {
    title: 'Buscar',
    fieldLabel: 'Buscar artículos',
    placeholder: 'Nombre, descripción o etiqueta',
    clear: 'Borrar búsqueda',
    minChars: 'Escribe al menos 2 letras',
    fromCache: 'Resultados de la copia guardada en el teléfono',
    introTitle: 'Encuentra cualquier cosa',
    introText:
      'Busca por nombre, descripción o lo que la IA vio en la foto. Te decimos en qué caja está.',
    recentTitle: 'Recientes',
    recentClearAll: 'Borrar recientes',
    recentCleared: 'Recientes borradas',
    recentRemove: (q: string) => `Quitar «${q}» de recientes`,
    recentUse: (q: string) => `Buscar «${q}» otra vez`,
    count: (n: number) => (n === 1 ? '1 resultado' : `${n} resultados`),
    emptyTitle: 'Nada con ese nombre',
    emptyText: (q: string) =>
      `No encontramos «${q}». Prueba con una palabra más corta, en singular, o con otra forma de llamarlo.`,
    errorTitle: 'No se pudo buscar',
    retry: 'Reintentar',
    viewBox: 'Ver caja',
    viewBoxA11y: (box: string) => `Ver la caja ${box}`,
    borrowed: 'Prestado',
    borrowedTo: (who: string) => `Prestado a ${who}`,
    rowA11y: (name: string, location: string, box: string, lent: boolean) =>
      `${name}, en ${location ? `${location}, ` : ''}caja ${box}${
        lent ? ', prestado' : ''
      }`,
    rowHint: 'Abre el artículo',
    noPhoto: 'Sin foto',
  },
} as const;
