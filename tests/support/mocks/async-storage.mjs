// In-memory AsyncStorage with the same promise-based API.
const store = new Map();

const AsyncStorage = {
  async getItem(key) {
    return store.has(key) ? store.get(key) : null;
  },
  async setItem(key, value) {
    store.set(key, String(value));
  },
  async removeItem(key) {
    store.delete(key);
  },
  async multiRemove(keys) {
    for (const key of keys) store.delete(key);
  },
  async getAllKeys() {
    return [...store.keys()];
  },
  async clear() {
    store.clear();
  },
  /** Test helper: wipe everything between tests. */
  __reset() {
    store.clear();
  },
};

export default AsyncStorage;
