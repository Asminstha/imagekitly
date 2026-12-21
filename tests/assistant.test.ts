import test from 'node:test';
import assert from 'node:assert/strict';
import { reply, MAX_INPUT_CHARS } from '../src/assistant/engine';
import { KB, SUGGESTIONS } from '../src/assistant/knowledge';
import { detectSensitive } from '../src/assistant/sensitive';
import { ROUTES } from '../src/config/routes';
import { buildStructuredData } from '../src/config/structured';

const paths = new Set(ROUTES.map((r) => r.path));

test('assistant: every knowledge-base link points to a real route (anchors allowed)', () => {
  for (const e of KB) for (const l of e.links ?? []) assert.ok(paths.has(l.to.split('#')[0]!), `${e.id} -> ${l.to}`);
});

test('assistant: every suggestion and sample question gets a real answer', () => {
  for (const q of [...SUGGESTIONS, ...KB.map((e) => e.q)]) {
    const r = reply(q);
    assert.equal(r.kind === 'answer' || r.kind === 'conversion', true, `no answer for: ${q} (${r.kind})`);
  }
});

test('assistant: each knowledge entry is reachable by its own question', () => {
  for (const e of KB) assert.equal(reply(e.q).text, e.a, `entry ${e.id} not selected by its question`);
});

test('assistant: privacy answer says images are not uploaded', () => {
  assert.match(reply('do you upload my photos to your server?').text, /No\. Your images are processed in your browser/);
});

test('assistant: conversion questions are honest about supported formats', () => {
  assert.match(reply('can I convert heic to jpg').text, /Yes, you can convert HEIC \/ HEIF to JPEG/);
  assert.equal(reply('png to webp').links[0]?.to, '/tools/png-to-webp');
  assert.match(reply('jpg to gif').text, /cannot save as GIF/);
  assert.match(reply('cr2 to jpg').text, /camera RAW/);
  assert.match(reply('png to jpg').text, /transparen/);
});

test('assistant: out-of-scope questions are declined honestly, not invented', () => {
  const r = reply('who won the football world cup');
  assert.equal(r.kind, 'unknown');
  assert.match(r.text, /not an AI model/);
});

test('assistant: input limits and empties', () => {
  assert.equal(reply('   ').kind, 'empty');
  assert.match(reply('a'.repeat(MAX_INPUT_CHARS + 1)).text, /under 300/);
});

test('sensitive data is detected and never echoed', () => {
  const cases: [string, string][] = [
    ['my card is 4111 1111 1111 1111 please help', 'payment card'],
    ['email me at jane.doe@example.com', 'email'],
    ['call +977 9812345678 now', 'phone'],
    ['my password is Hunter2!', 'password'],
    ['pin: 4821', 'password'],
    ['key sk-live-abcdefghijklmnop1234', 'API key'],
    ['AKIAIOSFODNN7EXAMPLE', 'API key'],
    ['-----BEGIN RSA PRIVATE KEY-----', 'private key'],
    ['ssn 123-45-6789', 'national ID'],
    ['https://user:secret@host.example/x', 'credentials'],
  ];
  for (const [text, label] of cases) {
    const r = reply(text);
    assert.equal(r.kind, 'sensitive', text);
    assert.match(r.text, new RegExp(label), text);
    for (const frag of ['4111', 'jane.doe', 'Hunter2', 'AKIA', '123-45', 'secret@']) assert.ok(!r.text.includes(frag), `reply echoed ${frag}`);
  }
});

test('ordinary questions are not flagged as sensitive', () => {
  for (const q of ['how do I compress a 4000x3000 photo to 200 KB?', 'is a 12 MB png ok', 'what is the token limit', 'convert 5 images to webp', 'what is 2024 12 18', 'resize to 1080 x 1350']) {
    assert.equal(detectSensitive(q), null, q);
  }
});

test('structured data: home has Organization, WebSite, WebApplication, FAQ; guide has HowTo; no fake ratings', () => {
  const abs = (p: string) => `https://x.test${p}`;
  const types = (p: string) => buildStructuredData(ROUTES.find((r) => r.path === p)!, abs).map((o) => (o as { '@type': string })['@type']);
  assert.deepEqual(types('/'), ['Organization', 'WebSite', 'WebApplication', 'FAQPage']);
  assert.ok(types('/guide').includes('HowTo'));
  assert.ok(types('/tools/heic-to-jpg').includes('HowTo'));
  const all = JSON.stringify(ROUTES.flatMap((r) => buildStructuredData(r, abs)));
  assert.ok(!/aggregateRating|ratingValue|reviewCount/.test(all));
});
