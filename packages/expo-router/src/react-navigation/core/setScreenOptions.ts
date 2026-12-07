type OptionsWriter = (options: object) => void;

// Internal screen configuration still applies while a stack screen is preloaded.
export const screenOptionsWriters = new WeakMap<object, OptionsWriter>();

export function setScreenOptions(navigation: { setOptions: OptionsWriter }, options: object) {
  const writeOptions = screenOptionsWriters.get(navigation);
  if (writeOptions) {
    writeOptions(options);
  } else {
    navigation.setOptions(options);
  }
}
