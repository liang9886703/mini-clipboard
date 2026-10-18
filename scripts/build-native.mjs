import { spawnSync } from 'node:child_process';
import { mkdirSync, chmodSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(dirname(fileURLToPath(import.meta.url)));
if (process.platform !== 'darwin') throw new Error('The clipboard helper requires macOS / AppKit');
const output = join(root,'native/bin/clipboard-files');
mkdirSync(dirname(output),{recursive:true});
const result = spawnSync('xcrun',['swiftc','-O','-framework','AppKit',join(root,'native/ClipboardFiles.swift'),'-o',output],{stdio:'inherit',timeout:20*60*1000});
if (result.error || result.status !== 0) { console.error('Native helper build failed'); process.exit(1); }
chmodSync(output,0o755);
console.log('Built native/bin/clipboard-files');
