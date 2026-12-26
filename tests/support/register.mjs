// Lets `node --test` import the app's TypeScript/TSX source directly:
// extensionless relative imports resolve to .ts/.tsx, the source is transpiled with the
// project's own TypeScript, and native-only packages are swapped for small test doubles.
import { register } from 'node:module';

register('./loader.mjs', import.meta.url);
