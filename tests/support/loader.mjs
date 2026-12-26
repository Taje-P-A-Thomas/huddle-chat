import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const mocksDir = new URL('./mocks/', import.meta.url);

// Packages that need a device (or bundler) are replaced with plain stand-ins in tests.
const MOCKS = {
  '@react-native-async-storage/async-storage': 'async-storage.mjs',
  'react-native': 'react-native.mjs',
  'expo-haptics': 'expo-haptics.mjs',
  'expo-network': 'expo-network.mjs',
  'expo-constants': 'expo-constants.mjs',
  'expo-secure-store': 'expo-secure-store.mjs',
  'expo-notifications': 'expo-notifications.mjs',
  'expo-calendar': 'expo-calendar.mjs',
};

const EXTENSIONS = ['.ts', '.tsx', '.js', '.mjs', '/index.ts', '/index.tsx', '/index.js'];

function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

export async function resolve(specifier, context, nextResolve) {
  if (Object.hasOwn(MOCKS, specifier)) {
    return { url: new URL(MOCKS[specifier], mocksDir).href, shortCircuit: true };
  }
  // The `@/` path alias from tsconfig points at ./src.
  if (specifier.startsWith('@/')) {
    specifier = pathToFileURL(`${process.cwd()}/src/${specifier.slice(2)}`).href;
  }
  const relative = specifier.startsWith('./') || specifier.startsWith('../') || specifier.startsWith('file:');
  if (relative && context.parentURL?.startsWith('file:')) {
    const base = fileURLToPath(new URL(specifier, context.parentURL));
    if (!isFile(base)) {
      for (const ext of EXTENSIONS) {
        if (existsSync(base + ext) && isFile(base + ext)) {
          return { url: pathToFileURL(base + ext).href, shortCircuit: true };
        }
      }
    }
  }
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    // Packages without an "exports" map (e.g. next/headers) need the .js extension under ESM.
    if (error?.code === 'ERR_MODULE_NOT_FOUND' && !relative && !specifier.endsWith('.js')) {
      return nextResolve(`${specifier}.js`, context);
    }
    throw error;
  }
}

export async function load(url, context, nextLoad) {
  if (url.startsWith('file:') && /\.(ts|tsx)$/.test(url) && !url.includes('/node_modules/')) {
    const source = readFileSync(fileURLToPath(url), 'utf8');
    const { outputText } = ts.transpileModule(source, {
      fileName: fileURLToPath(url),
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    });
    return { format: 'module', source: outputText, shortCircuit: true };
  }
  return nextLoad(url, context);
}
