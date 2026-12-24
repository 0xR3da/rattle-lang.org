#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ECOSYSTEM_PATH = resolve(process.cwd(), 'src/data/ecosystem.json');
const VALID_CATEGORIES = new Set(['official', 'tools', 'audits', 'discussions']);
const VALID_STATUSES = new Set(['has-proofs', 'unproved', 'tooling', 'untrusted-binary']);
const REQUIRED_FIELDS = ['title', 'url', 'category', 'author', 'date', 'tag', 'description'];
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_NON_ISO_DATES = new Set(['2026', 'Prior Work']);

function normalizeUrl(url) {
  return url.trim().toLowerCase().replace(/\/+$/, '');
}

let raw;
try {
  raw = readFileSync(ECOSYSTEM_PATH, 'utf8');
} catch (err) {
  console.error(`Failed to read ${ECOSYSTEM_PATH}: ${err.message}`);
  process.exit(1);
}

let entries;
try {
  entries = JSON.parse(raw);
} catch (err) {
  console.error(`Invalid JSON in src/data/ecosystem.json: ${err.message}`);
  process.exit(1);
}

if (!Array.isArray(entries)) {
  console.error('src/data/ecosystem.json must be a top-level JSON array.');
  process.exit(1);
}

const errors = [];
const warnings = [];
const seenUrls = new Map();
const seenTitles = new Map();

entries.forEach((entry, idx) => {
  const label = `Entry #${idx}${entry?.title ? ` ("${entry.title}")` : ''}`;

  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    errors.push(`${label}: must be a JSON object.`);
    return;
  }

  for (const field of REQUIRED_FIELDS) {
    if (typeof entry[field] !== 'string' || entry[field].trim() === '') {
      errors.push(`${label}: missing or empty required string field "${field}".`);
    }
  }

  if (typeof entry.url === 'string' && !/^https?:\/\/\S+$/.test(entry.url.trim())) {
    errors.push(`${label}: "url" must start with http:// or https:// (got "${entry.url}").`);
  }

  if (typeof entry.category === 'string' && !VALID_CATEGORIES.has(entry.category)) {
    errors.push(
      `${label}: invalid "category" "${entry.category}" (allowed: ${[...VALID_CATEGORIES].join(', ')}).`,
    );
  }

  if ('status' in entry && entry.status !== undefined) {
    if (typeof entry.status !== 'string' || !VALID_STATUSES.has(entry.status)) {
      errors.push(
        `${label}: invalid "status" "${entry.status}" (allowed: ${[...VALID_STATUSES].join(', ')}).`,
      );
    } else if (entry.category !== 'tools') {
      errors.push(`${label}: "status" is only supported for category "tools".`);
    }
  } else if (entry.category === 'tools') {
    warnings.push(
      `${label}: "tools" entry is missing "status" (${[...VALID_STATUSES].join(' | ')}).`,
    );
  }

  if (typeof entry.date === 'string') {
    const d = entry.date.trim();
    if (!ISO_DATE_RE.test(d) && !ALLOWED_NON_ISO_DATES.has(d)) {
      errors.push(`${label}: "date" must be YYYY-MM-DD (got "${entry.date}").`);
    } else if (ISO_DATE_RE.test(d)) {
      const parsed = new Date(`${d}T00:00:00Z`);
      if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== d) {
        errors.push(`${label}: "date" is not a valid calendar date ("${d}").`);
      }
    }
  }

  if (typeof entry.url === 'string' && entry.url.trim() !== '') {
    const normUrl = normalizeUrl(entry.url);
    if (seenUrls.has(normUrl)) {
      errors.push(`${label}: duplicate "url" "${entry.url}" (first seen at entry #${seenUrls.get(normUrl)}).`);
    } else {
      seenUrls.set(normUrl, idx);
    }
  }

  if (typeof entry.title === 'string' && entry.title.trim() !== '') {
    const normTitle = entry.title.trim().toLowerCase();
    if (seenTitles.has(normTitle)) {
      errors.push(
        `${label}: duplicate "title" "${entry.title}" (first seen at entry #${seenTitles.get(normTitle)}).`,
      );
    } else {
      seenTitles.set(normTitle, idx);
    }
  }
});

if (warnings.length > 0) {
  console.warn(`Ecosystem validation warnings (${warnings.length}):`);
  for (const w of warnings) console.warn(`  - ${w}`);
}

if (errors.length > 0) {
  console.error(`Ecosystem validation failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`✓ src/data/ecosystem.json valid (${entries.length} entries checked).`);
