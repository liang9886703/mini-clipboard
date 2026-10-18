import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, '..');
const nativeBuild = spawn(process.execPath, [resolve(root, 'scripts/build-native.mjs')], { cwd: root, stdio: 'inherit' });
const built = await new Promise((done, reject) => { nativeBuild.once('error', reject); nativeBuild.once('exit', code => done(code)); });
if (built !== 0) process.exit(Number(built) || 1);
const server = await createServer({ root, server: { host: '127.0.0.1', port: 5173, strictPort: true } });
await server.listen();
const url = server.resolvedUrls.local[0];
const env = { ...process.env, VITE_DEV_SERVER_URL: url };
delete env.ELECTRON_RUN_AS_NODE;
const app = spawn(require('electron'), ['.'], { cwd: root, stdio: 'inherit', env });
let stopping = false;
async function close(code = 0) {
  if (stopping) return;
  stopping = true;
  if (!app.killed) app.kill('SIGTERM');
  await server.close();
  process.exit(code);
}
app.once('error', error => { console.error(error.message); void close(1); });
app.once('exit', code => void close(code ?? 0));
process.once('SIGINT', () => void close());
process.once('SIGTERM', () => void close());
console.log(`Renderer ready: ${url}`);
