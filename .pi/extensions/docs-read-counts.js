import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectPath = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const docsPath = resolve(projectPath, 'docs');
const countsPath = resolve(projectPath, '.pi/docs-read-counts.json');

function expandPath(path) {
  const inputPath = path.replace(/^@/, '');
  if (inputPath === '~') return homedir();
  return inputPath.startsWith('~/') ? resolve(homedir(), inputPath.slice(2)) : inputPath;
}

function readCounts() {
  let counts;
  try {
    counts = JSON.parse(readFileSync(countsPath, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return new Map();
    throw new Error(`Cannot read ${countsPath}`, { cause: error });
  }

  if (
    counts === null || typeof counts !== 'object' || Array.isArray(counts) ||
    Object.values(counts).some(count => !Number.isSafeInteger(count) || count < 0)
  ) {
    throw new Error(`Invalid document read counts in ${countsPath}`);
  }
  return new Map(Object.entries(counts));
}

/** @param {import('@earendil-works/pi-coding-agent').ExtensionAPI} pi */
export default function (pi) {
  const pendingCounts = new Map();

  pi.on('tool_result', (event, ctx) => {
    if (event.toolName !== 'read' || event.isError || typeof event.input.path !== 'string') return;

    const filePath = resolve(ctx.cwd, expandPath(event.input.path));
    const documentPath = relative(docsPath, filePath);
    if (
      filePath !== resolve(projectPath, 'README.md') &&
      (!documentPath || documentPath === '..' || documentPath.startsWith(`..${sep}`) || isAbsolute(documentPath))
    ) return;

    const key = relative(projectPath, filePath).split(sep).join('/');
    pendingCounts.set(key, (pendingCounts.get(key) ?? 0) + 1);
  });

  pi.on('session_shutdown', () => {
    if (pendingCounts.size === 0) return;

    // Only merge reads observed by this runtime, never replay resumed or forked history.
    const counts = readCounts();
    for (const [documentPath, count] of pendingCounts) {
      const total = (counts.get(documentPath) ?? 0) + count;
      if (!Number.isSafeInteger(total)) throw new Error(`Read count overflow for ${documentPath}`);
      counts.set(documentPath, total);
    }

    const temporaryPath = `${countsPath}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temporaryPath, `${JSON.stringify(Object.fromEntries([...counts].sort()), null, 2)}\n`, 'utf8');
      renameSync(temporaryPath, countsPath);
      pendingCounts.clear();
    } finally {
      rmSync(temporaryPath, { force: true });
    }
  });
}
