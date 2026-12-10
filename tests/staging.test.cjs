const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const { checkPage } = require('../lib/check.cjs');

const config = {
  apiKey: 'test-key',
  allowedHost: 'staticbox.co',
  pageUrl: 'https://staticbox.co/staging/demo',
  expectedText: 'Staging example',
};

const page = (extra) => Response.json({ status: 200, url: config.pageUrl, content: config.expectedText, ...extra });

test('the hook skips its browser check when the deployment fails', () => {
  const result = spawnSync('./hooks/post-command', [], {
    encoding: 'utf8',
    env: { ...process.env, BUILDKITE_COMMAND_EXIT_STATUS: '18' },
  });
  assert.equal(result.status, 0, result.error?.message || result.stderr);
});

test('a 2xx page containing the expected marker passes', async () => {
  assert.equal(await checkPage(config, async (endpoint, options) => {
    assert.equal(endpoint, 'https://staticbox.co/api/browser/read');
    assert.equal(options.redirect, 'error');
    assert.equal(JSON.parse(options.body).url, config.pageUrl);
    return page();
  }), 200);
});

test('a missing marker fails the check', async () => {
  await assert.rejects(checkPage(config, async () => page({ content: 'Old release' })), /marker was not found/);
});

test('a page HTTP error fails despite a matching marker', async () => {
  await assert.rejects(checkPage(config, async () => page({ status: 503 })), /staging page returned HTTP 503/);
});

test('a page redirect outside staging fails', async () => {
  await assert.rejects(checkPage(config, async () => page({ url: 'https://example.com/' })), /redirected outside/);
});
