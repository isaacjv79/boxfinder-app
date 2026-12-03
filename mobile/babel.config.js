module.exports = {
  presets: ['module:@react-native/babel-preset'],
  // Debe ir al final: compila los worklets de Reanimated.
  plugins: ['react-native-worklets/plugin'],
};
