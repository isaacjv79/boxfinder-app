#!/usr/bin/env node
/**
 * Copia la versión del binario iOS (MARKETING_VERSION y CURRENT_PROJECT_VERSION
 * de project.pbxproj) a src/screens/people/appVersion.ts.
 *
 * Se ejecuta solo cada vez que Metro arranca o arma el bundle (metro.config.js),
 * así que el texto de «Yo» siempre coincide con el binario que lo contiene.
 * También a mano: `npm run sync-version`. Sin dependencias nativas.
 * Determinista: mismo contenido si la versión no cambió (sin fechas), y solo
 * escribe si difiere, para poder versionar appVersion.ts sin ensuciar el diff.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PBXPROJ = path.join(ROOT, 'ios/mobile.xcodeproj/project.pbxproj');
const OUT = path.join(ROOT, 'src/screens/people/appVersion.ts');

function read(setting, text) {
  const values = [...text.matchAll(new RegExp(`${setting} = ([^;]+);`, 'g'))].map(m =>
    m[1].trim().replace(/"/g, ''),
  );
  const unique = [...new Set(values)];
  if (unique.length !== 1) {
    throw new Error(`${setting}: se esperaba un único valor y hay ${unique.join(', ') || 'ninguno'}`);
  }
  return unique[0];
}

function syncVersion() {
  // Sin project.pbxproj (p. ej. checkout parcial o CI sin ios/) no se toca el
  // archivo generado: se conserva el existente y Metro sigue arrancando.
  if (!fs.existsSync(PBXPROJ)) {
    console.warn(`sync-version: no existe ${PBXPROJ}; se conserva appVersion.ts`);
    return null;
  }
  let text;
  let version;
  let build;
  try {
    text = fs.readFileSync(PBXPROJ, 'utf8');
    version = read('MARKETING_VERSION', text);
    build = read('CURRENT_PROJECT_VERSION', text);
  } catch (error) {
    console.warn(`sync-version: ${error.message}; se conserva appVersion.ts`);
    return null;
  }
  const content = `// Generado por scripts/sync-version.js desde project.pbxproj. No editar a mano.
/** Versión visible (MARKETING_VERSION). */
export const APP_VERSION = '${version}';
/** Número de compilación (CURRENT_PROJECT_VERSION). */
export const APP_BUILD = '${build}';
`;
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (current !== content) {
    fs.writeFileSync(OUT, content);
  }
  return { version, build };
}

module.exports = { syncVersion };

if (require.main === module) {
  const result = syncVersion();
  if (result) {
    console.log(`appVersion.ts → ${result.version} (${result.build})`);
  }
}
