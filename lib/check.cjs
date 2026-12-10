const { isIP } = require('node:net');

function stagingUrl(value, host) {
  if (!host || isIP(host) || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host)) {
    throw new Error('Set allowed-host to the exact staging hostname.');
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Set page-url to a valid HTTPS address.');
  }
  if (url.protocol !== 'https:' || url.hostname !== host || url.username || url.password || url.port) {
    throw new Error('Use an HTTPS page URL on the allowed host.');
  }
  return url.href;
}

async function checkPage({ apiKey, allowedHost, pageUrl, expectedText }, request = fetch) {
  const key = apiKey?.trim();
  const host = allowedHost?.trim().toLowerCase();
  const marker = expectedText?.trim();
  if (!key) throw new Error('Set STATICBOX_API_KEY in the Buildkite job environment.');
  if (!marker) throw new Error('Set expected-text to a visible release marker.');
  const url = stagingUrl(pageUrl, host);

  let response;
  try {
    response = await request('https://staticbox.co/api/browser/read', {
      method: 'POST',
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url, format: 'text', max_chars: 50000 }),
      signal: AbortSignal.timeout(90000),
    });
  } catch {
    throw new Error('The StaticBox request failed or timed out.');
  }
  if (response.status === 401) throw new Error('StaticBox rejected the API key.');
  if (response.status === 402) throw new Error('The StaticBox trial or plan needs to be renewed.');
  if (!response.ok) throw new Error('StaticBox returned HTTP ' + response.status + '.');

  const page = await response.json().catch(() => {
    throw new Error('StaticBox returned an invalid check response.');
  });
  if (!Number.isInteger(page?.status)) throw new Error('StaticBox did not receive a page HTTP status.');
  if (page.status < 200 || page.status >= 300) {
    throw new Error('The staging page returned HTTP ' + page.status + '.');
  }
  try {
    stagingUrl(page.url, host);
  } catch {
    throw new Error('The page redirected outside the allowed host.');
  }
  if (typeof page.content !== 'string' || !page.content.includes(marker)) {
    throw new Error('The release marker was not found in the first 50,000 characters of visible page text.');
  }
  return page.status;
}

if (require.main === module) {
  checkPage({
    apiKey: process.env.STATICBOX_API_KEY,
    allowedHost: process.env.BUILDKITE_PLUGIN_STATICBOX_STAGING_CHECK_ALLOWED_HOST,
    pageUrl: process.env.BUILDKITE_PLUGIN_STATICBOX_STAGING_CHECK_PAGE_URL,
    expectedText: process.env.BUILDKITE_PLUGIN_STATICBOX_STAGING_CHECK_EXPECTED_TEXT,
  }).then((status) => {
    console.log('StaticBox found the release marker (HTTP ' + status + ').');
  }).catch((error) => {
    console.error('StaticBox staging check failed. ' + error.message);
    process.exitCode = 1;
  });
}

module.exports = { checkPage };
