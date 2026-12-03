/**
 * Textos visibles de la app: ÚNICO punto de entrada (`t` o `es`). Objeto plano:
 * para añadir otro idioma, crear un archivo con el mismo tipo `Strings`.
 * Funciones para textos con variables. Las secciones grandes viven en
 * `es.<sección>.ts` y se montan aquí; las pantallas nunca las importan directo.
 *
 * Criterio de tono: tuteo; «Borrar» (nunca «Eliminar»); «Guardar» para
 * confirmar formularios; «Cancelar» para salir sin guardar; «Reintentar» tras
 * un error de red.
 */
import { boxes } from './es.boxes';
import { detail } from './es.detail';
import { find } from './es.find';
import { people } from './es.people';

export const es = {
  app: {
    name: 'BoxFinder',
  },
  common: {
    close: 'Cerrar',
    back: 'Volver',
    retry: 'Reintentar',
    undo: 'Deshacer',
    cancel: 'Cancelar',
    loading: 'Cargando',
    /** Ubicación en el estante, en texto (cabeceras de sección, resultado del escáner). */
    place: (row: number, column: string) => `Fila ${row} · Columna ${column}`,
  },
  tabs: {
    boxes: 'Cajas',
    search: 'Buscar',
    scan: 'Escanear',
    scanHint: 'Abre la cámara para leer la etiqueta de una caja',
    borrowed: 'Prestados',
    profile: 'Yo',
  },
  field: {
    showPassword: 'Mostrar contraseña',
    hidePassword: 'Ocultar contraseña',
  },
  holdToConfirm: {
    hint: 'Mantén presionado para confirmar',
  },
  toast: {
    dismissHint: 'Desliza hacia arriba para cerrar',
  },
  status: {
    failed: (n: number) =>
      n === 1
        ? '1 cambio no se pudo guardar'
        : `${n} cambios no se pudieron guardar`,
    offline: 'Sin conexión',
    offlinePending: (n: number) =>
      n === 1
        ? 'Sin conexión · 1 cambio en espera'
        : `Sin conexión · ${n} cambios en espera`,
    pending: (n: number) =>
      n === 1 ? '1 cambio por sincronizar' : `${n} cambios por sincronizar`,
    cached: 'Mostrando datos guardados',
    a11yHint: 'Abre el detalle de sincronización',
    sheetTitle: 'Sincronización',
    failedDetail:
      'El servidor rechazó estos cambios. Puedes reintentarlos o descartarlos; descartarlos no se puede deshacer.',
    offlineDetail:
      'Tus cambios se guardan en el teléfono y se envían solos cuando vuelva la conexión.',
    pendingDetail: 'Hay cambios esperando su turno para enviarse al servidor.',
    cachedDetail:
      'No se pudo hablar con el servidor; lo que ves es la última copia guardada en el teléfono.',
    syncNow: 'Sincronizar ahora',
    discardFailed: 'Mantén para descartar fallidos',
    discarded: 'Cambios fallidos descartados',
    syncDone: (ok: number) =>
      ok === 1 ? '1 cambio sincronizado' : `${ok} cambios sincronizados`,
    syncNothing: 'No había nada que enviar',
    retryDone: 'Datos al día',
    retryFailed: 'El servidor sigue sin responder',
    syncError: 'No se pudo sincronizar. Intenta más tarde.',
    failedListError: 'No se pudo leer el detalle.',
    more: (n: number) => `… y ${n} más`,
    entity: { container: 'Caja', item: 'Artículo' } as Record<string, string>,
    operation: {
      CREATE: 'crear',
      UPDATE: 'editar',
      DELETE: 'borrar',
    } as Record<string, string>,
  },
  auth: {
    loginTitle: 'Encuentra lo que guardaste',
    loginSubtitle: 'Entra para ver tus cajas y todo lo que hay dentro.',
    registerTitle: 'Crea tu cuenta',
    registerSubtitle:
      'Etiqueta una caja, toma fotos y encuéntralo todo después.',
    name: 'Nombre',
    namePlaceholder: 'Cómo te llamas',
    email: 'Correo',
    emailPlaceholder: 'tu@correo.com',
    password: 'Contraseña',
    passwordHint: 'Mínimo 6 caracteres',
    confirmPassword: 'Confirma la contraseña',
    login: 'Entrar',
    register: 'Crear cuenta',
    connecting: 'Conectando…',
    retrying: (attempt: number, max: number) =>
      `Reintentando (${attempt} de ${max})…`,
    noAccount: '¿No tienes cuenta?',
    createAccount: 'Crea una',
    haveAccount: '¿Ya tienes cuenta?',
    goLogin: 'Entra',
    sessionExpired: 'Tu sesión venció. Entra de nuevo para seguir.',
    loginFailed: 'No se pudo entrar',
    registerFailed: 'No se pudo crear la cuenta',
    errors: {
      nameRequired: 'Escribe tu nombre',
      emailRequired: 'Escribe tu correo',
      emailInvalid: 'Revisa el correo; parece incompleto',
      passwordRequired: 'Escribe tu contraseña',
      passwordShort: 'Usa al menos 6 caracteres',
      passwordMismatch: 'Las contraseñas no coinciden',
    },
  },
  boxes,
  detail,
  find,
  people,
};

export type Strings = typeof es;

/** Atajo: `t.auth.login`. */
export const t: Strings = es;
