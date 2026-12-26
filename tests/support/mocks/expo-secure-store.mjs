// In-memory SecureStore with the same async API.
const store = new Map();
export const getItemAsync = async (key) => (store.has(key) ? store.get(key) : null);
export const setItemAsync = async (key, value) => {
  store.set(key, String(value));
};
export const deleteItemAsync = async (key) => {
  store.delete(key);
};
/** Test helper: read what was saved. */
export const __peek = (key) => store.get(key) ?? null;
