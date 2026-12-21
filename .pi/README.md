# Project-local Pi extensions

## Document read counts

`extensions/docs-read-counts.js` counts successful `read` tool calls for files
under this repository's `docs/` directory (including nested directories) and the
root `README.md`. Every repeat or partial read counts once. Failed reads, other
tools, and files outside these locations do not count. Paths with a leading `@`
are supported.

Trust this project and run `/reload` once to enable the extension in an already
running Pi session. Subsequent sessions load it automatically.

On shutdown (quit, new session, resume another session, or fork), pending counts
are added to `.pi/docs-read-counts.json`. Reload also flushes pending counts so
nothing is lost. Paths are repository-relative:

```json
{
  "README.md": 3,
  "docs/schema.md": 5,
  "docs/state.md": 2
}
```

Only calls observed while the extension is loaded count; resumed/forked history
is not recounted. Existing totals are preserved and incremented. Invalid existing
JSON or counts raise an error rather than being overwritten. Updates replace the
file atomically, but concurrent Pi processes writing it are not synchronized.
Forced termination (SIGKILL or a crash) cannot reliably save pending counts.

Test the extension with Node.js:

```sh
node --test .pi/tests/docs-read-counts.test.mjs
```
