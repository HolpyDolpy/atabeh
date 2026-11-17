import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const source = path.join(root, '.next', 'server', 'chunks', 'static', 'wasm');
const destination = path.join(root, '.open-next', 'server-functions', 'default', 'static', 'wasm');

try {
  const files = (await fs.readdir(source, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.wasm'));

  if (!files.length) {
    console.log('No server WASM assets need packaging.');
  } else {
    await fs.mkdir(destination, { recursive: true });
    await Promise.all(files.map((file) => fs.copyFile(
      path.join(source, file.name),
      path.join(destination, file.name)
    )));

    // OpenNext's webpack runtime normally reads this file from a server-side
    // static/wasm path. Cloudflare's workerd runtime disallows compiling raw
    // WASM bytes during a request, so the Worker entry imports this same file
    // as a CompiledWasm module. Point OpenNext at that precompiled module.
    console.log(`Packaged ${files.length} server WASM asset${files.length === 1 ? '' : 's'} for OpenNext.`);
  }
} catch (error) {
  if (error?.code === 'ENOENT') {
    console.log('No server WASM assets found.');
  } else {
    throw error;
  }
}
