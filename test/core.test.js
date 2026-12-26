import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTree, find, kindOf, leaves, parseRepo, short, squarify } from '../site/core.js';

test('sorts files into kinds and drops binary files', () => {
  for (const [p, k] of [['src/a.ts', 'code'], ['README.md', 'docs'], ['LICENSE', 'docs'], ['a/config.yml', 'data'], ['package-lock.json', 'generated'], ['web/dist/app.js', 'generated'], ['a.min.js', 'generated'], ['logo.png', null], ['distance.js', 'code'], ['Makefile', 'code']]) assert.equal(kindOf(p), k, p);
});
test('understands repo names and links', () => {
  assert.deepEqual(parseRepo(' https://github.com/a/b.js.git '), { owner: 'a', repo: 'b.js', branch: undefined });
  assert.deepEqual(parseRepo('github.com/a/b/tree/feature/x?tab=readme'), { owner: 'a', repo: 'b', branch: 'feature/x' });
  assert.equal(parseRepo('git@github.com:a/b.git').repo, 'b');
  for (const bad of ['', 'a', 'a/b/c', 'https://example.com/a/b', 'a/..']) assert.equal(parseRepo(bad), null, bad);
});
test('folders add up to their files', () => {
  const root = buildTree([{ path: 'src/a.js', size: 400 }, { path: 'src/deep/b.js', size: 800 }, { path: 'README.md', size: 375 }, { path: 'x.png', size: 9e6 }, { path: 'yarn.lock', size: 9e6 }], new Set(['generated']));
  assert.equal(root.tokens, 400); assert.equal(root.files, 3);
  assert.equal(find(root, 'src').tokens, 300); assert.equal(find(root, 'nope/x'), undefined);
  assert.deepEqual(leaves(root).map((l) => l.path).sort(), ['README.md', 'src/a.js', 'src/deep/b.js']);
});
test('a file called __proto__ is harmless', () => assert.equal(find(buildTree([{ path: '__proto__/a.js', size: 4 }]), '__proto__').tokens, 1));
test('the map fills the whole area in proportion, without overlap', () => {
  const items = [900, 400, 300, 100, 50, 20, 1, 0].map((tokens) => ({ tokens })), tiles = squarify(items, { x: 0, y: 0, w: 800, h: 500 });
  assert.equal(tiles.length, 7);
  for (const t of tiles) {
    assert.ok(Math.abs(t.w * t.h - (t.item.tokens / 1771) * 400000) < 1e-3);
    assert.ok(t.x > -1e-6 && t.y > -1e-6 && t.x + t.w < 800.001 && t.y + t.h < 500.001);
    for (const o of tiles) if (o !== t) assert.ok(t.x + t.w <= o.x + 1e-6 || o.x + o.w <= t.x + 1e-6 || t.y + t.h <= o.y + 1e-6 || o.y + o.h <= t.y + 1e-6);
  }
});
test('short numbers', () => assert.deepEqual([999, 1500, 25400, 2.34e6].map(short), ['999', '1.5K', '25K', '2.3M']));
