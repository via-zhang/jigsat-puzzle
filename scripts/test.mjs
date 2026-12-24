/**
 * Runs Vitest from the folder's canonical path. On Windows, terminals opened by some
 * editors start in "c:\..." rather than "C:\...", which makes Vitest 5 load itself
 * twice and fail with "Cannot read properties of undefined (reading 'config')".
 */
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { join } from 'node:path';

const root = realpathSync.native(process.cwd());
const vitest = join(root, 'node_modules', 'vitest', 'vitest.mjs');
const { status } = spawnSync(process.execPath, [vitest, 'run', ...process.argv.slice(2)], { cwd: root, stdio: 'inherit' });
process.exit(status ?? 1);
