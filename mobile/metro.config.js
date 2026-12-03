const fs = require('fs');
const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const { syncVersion } = require('./scripts/sync-version');

// La versión que muestra «Yo» sale del mismo project.pbxproj que firma el binario.
try {
  syncVersion();
} catch (error) {
  console.warn(`[version] no se pudo sincronizar: ${error.message}`);
}

/**
 * Modo demostración (solo desarrollo). Ver src/dev/demoMode.ts.
 * Se enciende únicamente si:
 *   - existe demo.local.json (no versionado) con "enabled": true, y
 *   - Metro corre como servidor de desarrollo (`react-native start`) o el
 *     bundle se arma para el SIMULADOR de iOS (PLATFORM_NAME=iphonesimulator).
 * Un archive para App Store (iphoneos) o un bundle de Android nunca lo incluye.
 */
const DEMO_CONFIG = path.join(__dirname, 'demo.local.json');
const DEMO_ON = path.join(__dirname, 'src/dev/demo/demoMode.on.ts');

function demoAllowed() {
  const devServer = process.argv.includes('start');
  const simulatorBundle = process.env.PLATFORM_NAME === 'iphonesimulator';
  if (!devServer && !simulatorBundle) {
    return false;
  }
  try {
    return JSON.parse(fs.readFileSync(DEMO_CONFIG, 'utf8')).enabled === true;
  } catch {
    return false;
  }
}

const demoOn = demoAllowed();
if (demoOn) {
  console.warn('[demo] MODO DEMOSTRACIÓN ENCENDIDO (demo.local.json)');
}

const config = {
  resolver: {
    resolveRequest: (context, moduleName, platform) => {
      if (demoOn && /(^|\/)dev\/demoMode$/.test(moduleName)) {
        return { type: 'sourceFile', filePath: DEMO_ON };
      }
      return context.resolveRequest(context, moduleName, platform);
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
