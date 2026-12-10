/**
 * @file tests/helpers/rn_loader.ts
 * @description Node.js ESM loader hooks to redirect react-native & async-storage to test mocks,
 * and support extensionless relative imports used by React Native / Metro.
 */

import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rnMockUrl = new URL('./rn_mock.ts', import.meta.url).href;
const storageMockUrl = new URL('./async_storage_mock.ts', import.meta.url).href;

type ResolveContext = { parentURL?: string; conditions?: string[]; [key: string]: unknown };
type ResolveResult = { url: string; format?: string; shortCircuit?: boolean };
type NextResolve = (specifier: string, context: ResolveContext) => Promise<ResolveResult>;

export async function resolve(
  specifier: string,
  context: ResolveContext,
  nextResolve: NextResolve,
): Promise<ResolveResult> {
  /* `format` sengaja TIDAK dipaksa 'module': Node menentukan format dari
   * ekstensi `.ts` (module-typescript) sehingga anotasi tipe pada mock ikut
   * di-strip. Memaksa 'module' membuat berkas .ts diperlakukan sebagai JS
   * biasa dan gagal parse begitu ada anotasi. */
  if (specifier === 'react-native') {
    return {
      shortCircuit: true,
      url: rnMockUrl,
    };
  }
  if (specifier === '@react-native-async-storage/async-storage') {
    return {
      shortCircuit: true,
      url: storageMockUrl,
    };
  }

  // Handle extensionless relative imports like '../config/constants'
  if (specifier.startsWith('./') || specifier.startsWith('../')) {
    try {
      return await nextResolve(specifier, context);
    } catch (err) {
      if (err instanceof Error && 'code' in err && err.code === 'ERR_MODULE_NOT_FOUND') {
        const parentUrl = context.parentURL;
        if (parentUrl && parentUrl.startsWith('file:')) {
          const parentDir = fileURLToPath(new URL('.', parentUrl));
          const withJs = new URL(`${specifier}.js`, parentUrl).href;
          return await nextResolve(withJs, context);
        }
      }
      throw err;
    }
  }

  return nextResolve(specifier, context);
}
