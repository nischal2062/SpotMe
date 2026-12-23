import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
// Resolve through the actual parents so a nested vulnerable/incorrect copy
// cannot make these checks pass by testing an unrelated top-level package.
const svgRequire = createRequire(require.resolve('react-native-svg'));
const selectRequire = createRequire(svgRequire.resolve('css-select'));
const select = svgRequire('css-select').default;
const { Element, Text } = selectRequire('domhandler');
const plist = createRequire(require.resolve('xcode'))('simple-plist');
const fingerprintRequire = createRequire(require.resolve('@expo/fingerprint'));
const paths = fingerprintRequire('./utils/Path.js');

test('SVG selectors still match classes, attributes, child relations, and pseudos', () => {
  const root = new Element('svg', { class: 'trail' });
  const orange = new Element('path', { id: 'route', fill: 'orange' });
  const black = new Element('path', { id: 'marker', fill: 'black' });
  const label = new Element('text', {}, [new Text('Longleaf Trace')]);
  root.children = [orange, black, label];
  for (const [index, child] of root.children.entries()) {
    child.parent = root;
    child.prev = root.children[index - 1] ?? null;
    child.next = root.children[index + 1] ?? null;
  }
  assert.deepEqual(select('.trail > path[fill="orange"]', [root], { xmlMode: true }), [orange]);
  assert.deepEqual(select('path:not([fill="black"])', [root], { xmlMode: true }), [orange]);
  assert.deepEqual(select('path:nth-child(2)', [root], { xmlMode: true }), [black]);
  assert.deepEqual(select('text:contains("Longleaf")', [root], { xmlMode: true }), [label]);
});

test('SVG selectors still support the custom tree adapter used by native SVG', () => {
  const route = { tag: 'path', props: { fill: 'orange' }, children: [], parent: null };
  const root = { tag: 'svg', props: { class: 'trail' }, children: [route], parent: null };
  route.parent = root;
  const visit = (nodes, predicate) => nodes.flatMap(node => [
    ...(predicate(node) ? [node] : []), ...visit(node.children, predicate),
  ]);
  const adapter = {
    isTag: node => typeof node === 'object',
    getName: node => node.tag,
    getParent: node => node.parent,
    getChildren: node => node.children,
    getSiblings: node => node.parent?.children ?? [node],
    getAttributeValue: (node, name) => node.props[name],
    hasAttrib: (node, name) => Object.hasOwn(node.props, name),
    getText: () => '',
    removeSubsets: nodes => nodes,
    findAll: (predicate, nodes) => visit(nodes, predicate),
    findOne: (predicate, nodes) => visit(nodes, predicate)[0] ?? null,
    existsOne: (predicate, nodes) => visit(nodes, predicate).length > 0,
  };
  assert.deepEqual(select('.trail > path[fill="orange"]:first-child', [root], { adapter, xmlMode: true }), [route]);
});

test('Expo fingerprint ignores build folders and keeps negated source paths', () => {
  const ignores = ['**/node_modules/**', '**/.expo/**', 'assets/**', '!assets/keep.ttf'];
  assert.equal(paths.isIgnoredPath('node_modules/expo/package.json', ignores), true);
  assert.equal(paths.isIgnoredPath('.expo/settings.json', ignores), true);
  assert.equal(paths.isIgnoredPath('assets/generated/icon.png', ignores), true);
  assert.equal(paths.isIgnoredPath('assets/keep.ttf', ignores), false);
  assert.equal(paths.isIgnoredPath('src/Symbol.tsx', ignores), false);
  assert.equal(paths.isIgnoredPath('src/App.tsx', ['src/*.{ts,tsx}']), true);
  const dirs = paths.buildDirMatchObjects(paths.buildPathMatchObjects(ignores));
  assert.equal(paths.isIgnoredPathWithMatchObjects('node_modules', dirs), true);
  assert.equal(paths.isIgnoredPathWithMatchObjects('assets', dirs), false);
});

test('Xcode plist wrapper preserves Apple configuration values and XML escaping', () => {
  const settings = {
    CFBundleDisplayName: 'SpotMe & Campus <Fitness>',
    UIBackgroundModes: ['remote-notification'],
    UILaunchStoryboardName: 'SplashScreen',
    FeatureEnabled: true,
    RetryCount: 3,
    Nested: { Empty: '', Ratio: 1.5 },
    Timestamp: new Date('2026-12-22T12:00:00Z'),
  };
  assert.deepEqual(plist.parse(plist.stringify(settings)), settings);
  // New plist XML parsing returns Uint8Array rather than Buffer. SpotMe's
  // Xcode/Expo config consumes strings, arrays, booleans, and dictionaries;
  // separately check that any binary value retains its bytes in either format.
  const bytes = Buffer.from([1, 2, 3]);
  assert.deepEqual(Buffer.from(plist.parse(plist.stringify({ Data: bytes })).Data), bytes);
  const directory = mkdtempSync(join(tmpdir(), 'spotme-plist-compat-'));
  try {
    const file = join(directory, 'Info.plist');
    plist.writeFileSync(file, settings);
    assert.deepEqual(plist.readFileSync(file), settings);
    const binary = join(directory, 'Info.binary.plist');
    plist.writeBinaryFileSync(binary, settings);
    assert.deepEqual(plist.readFileSync(binary), settings);
    plist.writeBinaryFileSync(binary, { Data: bytes });
    assert.deepEqual(Buffer.from(plist.readFileSync(binary).Data), bytes);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
