#!/usr/bin/env node
// Instala o pre-push sem alterar outros hooks, como o post-commit do Notion.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const MARK = '# connect-service: verify';
const shim = `#!/bin/sh
${MARK}
hook="$(git rev-parse --show-toplevel)/.githooks/pre-push"
[ -x "$hook" ] || exit 0
exec "$hook" "$@"
`;

const dir = path.resolve(execFileSync('git', ['rev-parse', '--git-path', 'hooks'], { encoding: 'utf8' }).trim());
const target = path.join(dir, 'pre-push');
if (fs.existsSync(target) && !fs.readFileSync(target, 'utf8').includes(MARK)) {
  console.error('Já existe outro pre-push neste repositório. Nada foi alterado.');
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(target, shim);
fs.chmodSync(target, 0o755);
console.log('pre-push instalado.');
