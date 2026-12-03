/* eslint-env jest */
// Sustitutos de módulos nativos para poder montar <App /> en jest.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock'),
);
jest.mock('react-native-vision-camera', () => ({
  Camera: Object.assign(() => null, {
    getCameraPermissionStatus: jest.fn(() => 'granted'),
    requestCameraPermission: jest.fn(async () => 'granted'),
  }),
  useCameraDevice: jest.fn(() => null),
  useCodeScanner: jest.fn(() => ({})),
}));
jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));
// Gestos, animaciones y háptica: sus sustitutos oficiales.
require('react-native-gesture-handler/jestSetup');
jest.mock('react-native-worklets', () =>
  require('react-native-worklets/lib/module/mock'),
);
// Reanimated 4.6.0: con la resolución «native» de jest, su inicializador
// llama a una función que JSReanimated no implementa. Se usa el de web (no-op).
jest.mock('react-native-reanimated/src/initializers', () =>
  jest.requireActual('react-native-reanimated/src/initializers.ts'),
);
jest.mock('react-native-reanimated', () =>
  require('react-native-reanimated/mock'),
);
jest.mock('react-native-haptic-feedback', () => ({
  trigger: jest.fn(),
  default: {trigger: jest.fn()},
}));
