// Platform.OS defaults to 'ios'; a test may set it to 'web' or 'android'.
// Just enough of react-native for the app's logic modules to load under Node.
export const Platform = { OS: 'ios', select: (options) => options[Platform.OS] ?? options.native ?? options.default };
export const AppState = { currentState: 'active', addEventListener: () => ({ remove() {} }) };
export const StyleSheet = { create: (styles) => styles, hairlineWidth: 1 };
export const Dimensions = { get: () => ({ width: 390, height: 844, scale: 2, fontScale: 1 }) };
export const Alert = { alert() {} };
export const Linking = { openURL: async () => true };
export default { Platform, AppState, StyleSheet, Dimensions, Alert, Linking };
