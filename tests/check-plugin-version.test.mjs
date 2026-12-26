import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkPluginVersion, PINS } from '../scripts/check-plugin-version.mjs';

const today = '2026-03-01';
const pin = { npm: '0.9.0', reason: 'waiting for docs', until: '2026-03-02' };
const behind = { site: '0.2.3', latest: '0.9.0', pins: [pin], today };

test('equal versions pass', () => {
  const result = checkPluginVersion({ site: '0.9.0', latest: '0.9.0', pins: [], today });
  assert.equal(result.ok, true);
});

test('a newer npm release without a pin fails with instructions', () => {
  const result = checkPluginVersion({ ...behind, pins: [] });
  assert.equal(result.ok, false);
  assert.match(result.message, /@medusapos\/medusa-plugin/);
  assert.ok(result.message.includes(behind.site));
  assert.ok(result.message.includes(behind.latest));
  assert.match(result.message, /siteConfig\.pluginVersion in lib\/site\.ts/);
  assert.match(result.message, /PINS in scripts\/check-plugin-version\.mjs/);
});

test('npm 0.10.0 is newer than site 0.9.0', () => {
  const result = checkPluginVersion({ site: '0.9.0', latest: '0.10.0', pins: [], today });
  assert.equal(result.ok, false);
  assert.match(result.message, /siteConfig\.pluginVersion/);
});

test('site 0.10.0 is ahead of npm 0.9.0', () => {
  const result = checkPluginVersion({ site: '0.10.0', latest: '0.9.0', pins: [], today });
  assert.equal(result.ok, true);
  assert.match(result.message, /ahead of npm's latest/);
});

test('a pin passes before and on its until date', () => {
  for (const date of [today, pin.until]) {
    const result = checkPluginVersion({ ...behind, today: date });
    assert.equal(result.ok, true);
    assert.ok(result.message.includes(pin.reason));
    assert.ok(result.message.includes(pin.until));
  }
});

test('a pin fails the day after its until date', () => {
  const result = checkPluginVersion({ ...behind, today: '2026-03-03' });
  assert.equal(result.ok, false);
  assert.match(result.message, /expired/);
  assert.ok(result.message.includes(pin.until));
  assert.ok(result.message.includes(pin.reason));
});

test('a current pin does not excuse a newer npm release', () => {
  const result = checkPluginVersion({ ...behind, latest: '0.9.1' });
  assert.equal(result.ok, false);
  assert.match(result.message, /siteConfig\.pluginVersion/);
});

test('a missing or malformed until date fails', () => {
  for (const until of [undefined, '2026-3-02']) {
    const result = checkPluginVersion({ ...behind, pins: [{ ...pin, until }] });
    assert.equal(result.ok, false);
    assert.match(result.message, /expired/);
  }
});

test('malformed npm versions fail', () => {
  for (const latest of [undefined, '', 'latest', '1.0.0-beta.1', '0.19']) {
    const result = checkPluginVersion({ ...behind, latest });
    assert.equal(result.ok, false);
    assert.match(result.message, /Invalid latest/);
    assert.ok(result.message.includes(String(JSON.stringify(latest))));
  }
});

test('a missing site version fails', () => {
  const result = checkPluginVersion({ ...behind, site: undefined });
  assert.equal(result.ok, false);
  assert.match(result.message, /Invalid site version: undefined/);
});

test('each configured pin has a version, reason and date', () => {
  for (const entry of PINS) {
    assert.match(entry.npm, /^\d+\.\d+\.\d+$/);
    assert.match(entry.reason, /\S/);
    assert.match(entry.until, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test('CLI checks npm output and fails when npm fails', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'check-plugin-version-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const site = readFileSync('lib/site.ts', 'utf8').match(/pluginVersion: '(\d+\.\d+\.\d+)',/);
  assert.ok(site);
  for (const [command, status, message] of [
    [`echo ${site[1]}`, 0],
    ['echo 999.0.0', 1, /::error::/],
    ['exit 0', 1, /Invalid latest/],
    ['exit 1', 1],
  ]) {
    writeFileSync(join(directory, 'npm'), `#!/bin/sh\n${command}\n`, { mode: 0o755 });
    const result = spawnSync(process.execPath, ['scripts/check-plugin-version.mjs'], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${directory}:${process.env.PATH}` },
    });
    assert.equal(result.status, status, command);
    if (message) assert.match(result.stdout, message);
  }
});

test('the workflow runs on schedule and manual dispatch only', () => {
  const workflow = readFileSync('.github/workflows/plugin-version.yml', 'utf8');
  assert.match(workflow, /^ +schedule:/m);
  assert.match(workflow, /^ +workflow_dispatch:/m);
  assert.doesNotMatch(workflow, /^ +(pull_request|push):/m);
});
