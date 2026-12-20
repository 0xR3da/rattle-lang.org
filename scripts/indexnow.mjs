import fs from 'node:fs';
import path from 'node:path';

const HOST = 'rattle-lang.org';
const ORIGIN = `https://${HOST}`;
const ENDPOINT = 'https://api.indexnow.org/IndexNow';
const PUBLIC_DIR = path.resolve('public');
const DIST_DIR = path.resolve('dist');
const FALLBACK_URLS = [
  `${ORIGIN}/`,
  `${ORIGIN}/about/`,
  `${ORIGIN}/agent-skills/`,
  `${ORIGIN}/compare/`,
  `${ORIGIN}/ecosystem/`,
  `${ORIGIN}/glossary/`,
  `${ORIGIN}/guide/`,
  `${ORIGIN}/install/`,
  `${ORIGIN}/threat-model/`,
  `${ORIGIN}/walkthroughs/`,
];

function findKey() {
  const candidates = fs
    .readdirSync(PUBLIC_DIR)
    .filter((file) => /^[0-9a-f]{32}\.txt$/.test(file));

  if (candidates.length === 0) {
    throw new Error(`No 32-character hex IndexNow key file found in ${PUBLIC_DIR}`);
  }
  if (candidates.length > 1) {
    throw new Error(`Multiple IndexNow key files found in ${PUBLIC_DIR}: ${candidates.join(', ')}`);
  }

  const filename = candidates[0];
  const expectedKey = filename.slice(0, -4);
  const contents = fs.readFileSync(path.join(PUBLIC_DIR, filename), 'utf8').trim();
  if (contents !== expectedKey) {
    throw new Error(`Key file ${filename} contents do not match filename`);
  }
  return expectedKey;
}

function readUrlsFromSitemap() {
  if (!fs.existsSync(DIST_DIR)) return null;

  const sitemapFiles = fs
    .readdirSync(DIST_DIR)
    .filter((file) => /^sitemap-\d+\.xml$/.test(file))
    .sort();

  if (sitemapFiles.length === 0) return null;

  const urls = new Set();
  for (const file of sitemapFiles) {
    const xml = fs.readFileSync(path.join(DIST_DIR, file), 'utf8');
    for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const url = match[1].trim();
      if (url.startsWith(ORIGIN)) urls.add(url);
    }
  }
  return urls.size > 0 ? Array.from(urls) : null;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const explicitUrls = args.filter((a) => !a.startsWith('--'));

  const key = findKey();
  const keyLocation = `${ORIGIN}/${key}.txt`;
  const urlList =
    explicitUrls.length > 0 ? explicitUrls : readUrlsFromSitemap() ?? FALLBACK_URLS;

  const payload = { host: HOST, key, keyLocation, urlList };

  if (dryRun) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });

  if (res.status === 200 || res.status === 202) {
    console.log(`IndexNow accepted ${urlList.length} URL(s) (HTTP ${res.status}).`);
    return;
  }

  const body = await res.text().catch(() => '');
  console.error(`IndexNow submission failed (HTTP ${res.status}): ${body || res.statusText}`);
  process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
