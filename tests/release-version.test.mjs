import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const match = readFileSync('lib/site.ts', 'utf8').match(/release: '(\d+\.\d+\.\d+)',/);
assert.ok(match);
const release = match[1];

test("the changelog's newest entry is the site release", () => {
  const newest = readFileSync('content/docs/changelog.mdx', 'utf8').match(/^## (\d+\.\d+\.\d+)/m);
  assert.ok(newest);
  assert.equal(newest[1], release);
});

test('the docs index and plugin setup name the release', () => {
  for (const file of ['index.mdx', 'plugin-setup.mdx']) {
    const text = readFileSync(`content/docs/${file}`, 'utf8');
    assert.ok(text.includes(`v${release}`), file);
  }
});

test('the prerendered home page shows the release', () => {
  const html = readFileSync('.next/server/app/index.html', 'utf8');
  assert.ok(html.includes(`Beta · app ${release}`));
});

test('the home badge labels the release as the app', () => {
  const home = readFileSync('app/(home)/page.tsx', 'utf8');
  assert.ok(home.includes('{`Beta · app ${siteConfig.release}`}'), 'badge: app label from siteConfig');
  assert.ok(!home.includes('Beta · version'), 'badge: unlabelled version gone');
  assert.ok(!/Beta · app \d/.test(home), 'badge: number not typed by hand');
});

test('the install lines name the site plugin version', () => {
  const plugin = readFileSync('lib/site.ts', 'utf8').match(/pluginVersion: '(\d+\.\d+\.\d+)',/);
  assert.ok(plugin);
  const pluginVersion = plugin[1];
  const install = /npm install @medusapos\/medusa-plugin@(\d+\.\d+\.\d+)/g;
  const quickStart = [...readFileSync('content/docs/quick-start.mdx', 'utf8').matchAll(install)];
  assert.ok(quickStart.length > 0);
  for (const [, version] of quickStart) {
    assert.equal(version, pluginVersion);
  }
  const changelog = [...readFileSync('content/docs/changelog.mdx', 'utf8').matchAll(install)];
  assert.ok(changelog.length > 0);
  assert.equal(changelog[0][1], pluginVersion);
});
