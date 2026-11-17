import fs from 'node:fs/promises';
import path from 'node:path';

const classPath = path.join(process.cwd(), 'generated', 'client', 'internal', 'class.ts');
const source = await fs.readFile(classPath, 'utf8');
const pattern = /getQueryCompilerWasmModule: async \(\) => \{\s*const \{ default: module \} = await import\("\.\/query_compiler_bg\.wasm\?module"\)\s*return module\s*\}/;
const replacement = 'getQueryCompilerWasmModule: async () => globalThis.__ATABEH_PRISMA_QUERY_COMPILER_WASM__';

if (!pattern.test(source)) {
  if (source.includes('__ATABEH_PRISMA_QUERY_COMPILER_WASM__')) {
    console.log('Prisma workerd client is already prepared.');
    process.exit(0);
  }
  throw new Error('Prisma workerd WASM loader was not found in the generated client.');
}

await fs.writeFile(classPath, source.replace(pattern, replacement));
console.log('Prepared Prisma workerd client to use the precompiled Cloudflare WASM module.');
