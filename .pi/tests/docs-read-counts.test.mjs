import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

async function fixture(t) {
  const cwd = await mkdtemp(join(tmpdir(), 'pi-docs-read-counts-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const extensionPath = join(cwd, '.pi/extensions/docs-read-counts.mjs');
  await mkdir(join(cwd, '.pi/extensions'), { recursive: true });
  await copyFile(new URL('../extensions/docs-read-counts.js', import.meta.url), extensionPath);
  const { default: register } = await import(pathToFileURL(extensionPath).href);
  const countsPath = join(cwd, '.pi/docs-read-counts.json');
  const handlers = new Map();
  register({ on: (name, handler) => handlers.set(name, handler) });
  return {
    cwd,
    countsPath,
    read: (path, options = {}, contextCwd = cwd) => handlers.get('tool_result')({
      toolName: 'read', input: { path }, isError: false, ...options,
    }, { cwd: contextCwd }),
    shutdown: (reason = 'quit') => handlers.get('session_shutdown')({ reason }),
    counts: async () => {
      try {
        return JSON.parse(await readFile(countsPath, 'utf8'));
      } catch (error) {
        throw new Error('Cannot read test counts', { cause: error });
      }
    },
  };
}

test('counts repeated, partial, nested, absolute and @-prefixed document reads', async t => {
  const session = await fixture(t);

  session.read('docs/schema.md');
  session.read('./docs/schema.md', { input: { path: './docs/schema.md', offset: 20, limit: 5 } });
  session.read(join(session.cwd, 'docs/schema.md'));
  session.read('@docs/guides/start.md');
  session.read('../docs/schema.md', {}, join(session.cwd, 'src'));
  session.shutdown();

  assert.deepEqual(await session.counts(), { 'docs/guides/start.md': 1, 'docs/schema.md': 4 });
});

test('counts root README reads and adds them to existing totals', async t => {
  const session = await fixture(t);
  await writeFile(session.countsPath, '{"README.md":2}\n');

  session.read('@README.md');
  session.read('./README.md');
  session.read(join(session.cwd, 'README.md'));
  session.read('../README.md', {}, join(session.cwd, 'src'));
  session.read('README.md', { isError: true });
  session.shutdown();

  assert.deepEqual(await session.counts(), Object.fromEntries([['README.md', 6]]));
});

test('ignores errors, other tools and paths outside docs or the root README', async t => {
  const session = await fixture(t);

  session.read('docs/missing.md', { isError: true });
  session.read('docs/schema.md', { toolName: 'write' });
  session.read('examples/README.md');
  session.read('../README.md');
  session.read('README.md.bak');
  session.read('docs-other/schema.md');
  session.read('docs/../secret.md');
  session.read('../docs/schema.md');
  session.read('examples/docs/schema.md');
  session.read('docs');
  session.shutdown();

  await assert.rejects(readFile(session.countsPath), { code: 'ENOENT' });
});

test('adds to existing totals, flushes on reload, and never counts a batch twice', async t => {
  const session = await fixture(t);
  await writeFile(session.countsPath, '{"docs/schema.md":3,"docs/state.md":2}\n');

  session.read('docs/schema.md');
  session.shutdown('reload');
  session.shutdown();
  session.read('docs/schema.md');
  session.shutdown('new');

  assert.deepEqual(await session.counts(), { 'docs/schema.md': 5, 'docs/state.md': 2 });
});

for (const content of ['invalid json', 'null', '[]', '{"docs/schema.md":-1}', '{"docs/schema.md":"2"}']) {
  test(`does not overwrite invalid existing counts: ${content}`, async t => {
    const session = await fixture(t);
    await writeFile(session.countsPath, content);
    session.read('docs/schema.md');

    assert.throws(() => session.shutdown(), /Cannot read|Invalid document read counts/);

    assert.equal(await readFile(session.countsPath, 'utf8'), content);
  });
}
